#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${SERVER_HOST:-}" || -z "${SERVER_USER:-}" ]]; then
  echo "请先设置 SERVER_HOST 和 SERVER_USER。"
  echo "示例：SERVER_HOST=1.2.3.4 SERVER_USER=root SERVER_PATH=/opt/fitlog-ai ./deploy/deploy.sh"
  exit 1
fi

SERVER_PATH="${SERVER_PATH:-/opt/fitlog-ai}"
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
    && npm run build \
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
    && systemctl restart fitlog-ai"
elif [[ "${DEPLOY_MODE}" == "docker" ]]; then
  run_ssh "cd '${SERVER_PATH}' && docker compose up -d --build"
else
  echo "DEPLOY_MODE 只能是 docker 或 systemd。当前值：${DEPLOY_MODE}" >&2
  exit 1
fi
