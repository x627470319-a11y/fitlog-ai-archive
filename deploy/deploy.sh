#!/usr/bin/env bash
set -euo pipefail

# Require private deployment settings before tests, network access or backup rotation.
: "${SERVER_HOST:?请设置 SERVER_HOST}"
: "${SERVER_USER:?请设置 SERVER_USER}"
: "${SERVER_PATH:?请设置服务器上的应用目录 SERVER_PATH}"
: "${BACKUP_DIR:?请设置独立的备份目录 BACKUP_DIR}"
for dir in "$SERVER_PATH" "$BACKUP_DIR"; do
  if [[ ! "$dir" =~ ^/[a-zA-Z0-9._/-]+$ || "$dir" == *//* || "/${dir#/}/" == */../* || "/${dir#/}/" == */./* ]]; then
    echo "请使用无空格、无相对路径段的绝对目录。" >&2
    exit 1
  fi
done
SERVER_PATH="${SERVER_PATH%/}"
BACKUP_DIR="${BACKUP_DIR%/}"
if [[ "$SERVER_PATH/" == "$BACKUP_DIR/"* || "$BACKUP_DIR/" == "$SERVER_PATH/"* ||
      "$BACKUP_DIR/" == "$SERVER_PATH.upload/"* ]]; then
  echo "应用、临时上传与备份目录必须彼此独立。" >&2
  exit 1
fi

DEPLOY_MODE="${DEPLOY_MODE:-docker}"
REMOTE="${SERVER_USER}@${SERVER_HOST}"
SSH_ARGS=()
SSH_COMMAND="ssh"

if [[ -n "${SERVER_IDENTITY_FILE:-}" ]]; then
  SSH_ARGS=(-i "${SERVER_IDENTITY_FILE}")
  SSH_COMMAND="ssh -i ${SERVER_IDENTITY_FILE}"
fi

run_ssh() {
  if [[ ${#SSH_ARGS[@]} -gt 0 ]]; then
    ssh "${SSH_ARGS[@]}" "${REMOTE}" "$@"
  else
    ssh "${REMOTE}" "$@"
  fi
}

# Gate: typecheck + tests + qa:mobile on an isolated build. Any failure aborts before upload.
if [[ "${SKIP_PREDEPLOY_CHECK:-}" == "I_KNOW" ]]; then
  echo "⚠ predeploy check skipped (SKIP_PREDEPLOY_CHECK=I_KNOW)"
else
  ./deploy/predeploy-check.sh
fi

export NEXT_PUBLIC_BASE_PATH="${NEXT_PUBLIC_BASE_PATH:-/fitlog}"
GIT_SHA="$(git rev-parse --short HEAD 2>/dev/null || echo unknown)"

# Predeploy backup: consistent SQLite snapshot + uploads + the running standalone, keep the newest 3.
run_ssh "set -e; cd '${SERVER_PATH}'; stamp=\$(date +%Y%m%d-%H%M%S); prev=\$(cat .deployed-sha 2>/dev/null || echo unknown); \
  dest='${BACKUP_DIR}'/predeploy-\$stamp-\$prev; mkdir -p \$dest; \
  if [ -f data/fitlog.sqlite ]; then node -e \"const D=require('better-sqlite3');new D(process.argv[1],{readonly:true}).backup(process.argv[2]).then(()=>console.log('db backup ok'))\" '${SERVER_PATH}'/data/fitlog.sqlite \$dest/fitlog.sqlite; fi; \
  tar -czf \$dest/uploads.tgz uploads 2>/dev/null || true; \
  if [ -d .next/standalone ]; then rm -rf '${BACKUP_DIR}'/standalone.prev && cp -al .next/standalone '${BACKUP_DIR}'/standalone.prev; fi; \
  (ls -1dt '${BACKUP_DIR}'/predeploy-* | tail -n +4 | xargs -r rm -rf); echo backup: \$dest"

EXCLUDES=(.git .next node_modules audits tmp '*.log' tsconfig.tsbuildinfo .env.local .env .env.production ./data ./uploads ./releases ./current)
if command -v rsync >/dev/null 2>&1; then
  rsync -az --delete \
    -e "${SSH_COMMAND}" \
    --exclude ".git" \
    --exclude ".next" \
    --exclude "node_modules" \
    --exclude "audits" \
    --exclude "tmp" \
    --exclude "*.log" \
    --exclude "tsconfig.tsbuildinfo" \
    --exclude ".env.local" \
    --exclude ".env" \
    --exclude ".env.production" \
    --exclude "/data" \
    --exclude "/uploads" \
    --exclude "/releases" \
    --exclude "/current" \
    ./ "${REMOTE}:${SERVER_PATH}/"
else
  # No local rsync: stream a tar over ssh into a staging dir, then let the server's rsync do the --delete sync.
  echo "本机没有 rsync，改用 tar+ssh 上传"
  TAR_EX=(); for e in "${EXCLUDES[@]}"; do TAR_EX+=(--exclude="$e"); done
  tar -czf - "${TAR_EX[@]}" . | run_ssh "set -e; rm -rf '${SERVER_PATH}.upload' && mkdir -p '${SERVER_PATH}.upload' && tar -xzf - -C '${SERVER_PATH}.upload' \
    && rsync -a --delete --exclude .next --exclude node_modules --exclude .env --exclude .env.production --exclude .env.local \
       --exclude /data --exclude /uploads --exclude /releases --exclude /current --exclude .deployed-sha \
       '${SERVER_PATH}.upload/' '${SERVER_PATH}/' && rm -rf '${SERVER_PATH}.upload'"
fi

run_ssh "cd '${SERVER_PATH}' \
  && cp -n .env.production.example .env.production \
  && test -f .env || printf 'FITLOG_BIND_IP=127.0.0.1\n' > .env \
  && mkdir -p data uploads"

if [[ "${DEPLOY_MODE}" == "systemd" ]]; then
  # QA2 #26: `next build` wipes .next/ — if the live server runs from .next/standalone, its static
  # files vanish for the whole build (nginx logged 500s). Build first, then assemble an immutable
  # release (hard links, ~no extra disk), carry over the previous release's static chunks so open
  # tabs keep working, flip the `current` symlink and restart. Keeps the last 2 releases.
  # One-time switch (needs owner approval): systemd ExecStart → ${SERVER_PATH}/current/server.js.
  run_ssh "set -e; cd '${SERVER_PATH}' \
    && npm ci \
    && NEXT_PUBLIC_BASE_PATH='${NEXT_PUBLIC_BASE_PATH}' npm run build \
    && mkdir -p .next/standalone/.next/static .next/standalone/public \
    && rsync -a .next/static/ .next/standalone/.next/static/ \
    && rsync -a node_modules/better-sqlite3/ .next/standalone/node_modules/better-sqlite3/ \
    && rsync -a public/ .next/standalone/public/ \
    && stamp=\$(date +%Y%m%d-%H%M%S) && mkdir -p releases \
    && cp -al .next/standalone releases/\$stamp \
    && if [ -d current/.next/static ]; then rsync -a --ignore-existing current/.next/static/ releases/\$stamp/.next/static/; fi \
    && ln -sfn releases/\$stamp current \
    && (ls -1d releases/*/ | sort -r | tail -n +3 | xargs -r rm -rf) \
    && if systemctl cat fitlog-ai | grep -q '/current/server.js'; then echo '切换到 release '\$stamp; else echo '提示：systemd 仍从 .next/standalone 启动，构建期间会短暂 500；改 ExecStart 到 current/server.js 后即可无缝切换。'; fi \
    && systemctl restart fitlog-ai \
    && echo '${GIT_SHA}' > .deployed-sha"
elif [[ "${DEPLOY_MODE}" == "docker" ]]; then
  run_ssh "cd '${SERVER_PATH}' && docker compose up -d --build"
else
  echo "DEPLOY_MODE 只能是 docker 或 systemd。当前值：${DEPLOY_MODE}" >&2
  exit 1
fi
