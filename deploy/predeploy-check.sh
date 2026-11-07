#!/usr/bin/env bash
# Gate run by deploy/deploy.sh before anything is uploaded. Any failure aborts the deploy.
#   1) typecheck  2) test:programs + test:gym-sets  3) isolated build + qa:mobile (0 issues required)
# env: QA_WIDTHS (default 360,390,412,700,900), QA_SCALES (100,150), QA_PORT (3371), QA_ROUTES (optional)
set -euo pipefail
cd "$(dirname "$0")/.."
WIDTHS="${QA_WIDTHS:-360,390,412,700,900}"; SCALES="${QA_SCALES:-100,150}"; PORT="${QA_PORT:-3371}"
BP="${NEXT_PUBLIC_BASE_PATH:-/fitlog}"
OUT="tmp/predeploy"; rm -rf "$OUT"; mkdir -p "$OUT"
echo "▶ typecheck"; npx tsc --noEmit
echo "▶ tests"; npm run -s test:programs; npm run -s test:gym-sets
echo "▶ isolated build (basePath $BP)"
NEXT_PUBLIC_BASE_PATH="$BP" npm run -s build > "$OUT/build.log" 2>&1 || { tail -40 "$OUT/build.log"; exit 1; }
SA=.next/standalone
mkdir -p "$SA/.next/static" "$SA/public" "$SA/node_modules/better-sqlite3"
cp -a .next/static/. "$SA/.next/static/"; cp -a public/. "$SA/public/"; [ "$(realpath node_modules/better-sqlite3)" = "$(realpath "$SA/node_modules/better-sqlite3")" ] || cp -a node_modules/better-sqlite3/. "$SA/node_modules/better-sqlite3/"
DATA="$(mktemp -d)"; mkdir -p "$DATA/uploads"
FITLOG_DATA_DIR="$DATA" FITLOG_UPLOADS_DIR="$DATA/uploads" FITLOG_COOKIE_SECURE=false PORT="$PORT" HOSTNAME=127.0.0.1 NODE_ENV=production \
  node "$SA/server.js" > "$OUT/server.log" 2>&1 &
SRV=$!; trap 'kill $SRV 2>/dev/null || true; rm -rf "$DATA"' EXIT
for _ in $(seq 60); do curl -sf -o /dev/null "http://127.0.0.1:$PORT$BP/api/health" && break; sleep 1; done
curl -sf -o /dev/null "http://127.0.0.1:$PORT$BP/api/health" || { echo "server did not start"; tail -30 "$OUT/server.log"; exit 1; }
fail=0
IFS=, read -ra WS <<< "$WIDTHS"; IFS=, read -ra SS <<< "$SCALES"
# Each lint process shares this disposable DB. Do not pass FITLOG_DATA_DIR/QA_DB
# to workers: cleanup.after() uses a max-id range and would delete another
# worker's active guests. The EXIT trap removes the entire isolated DB instead.
JOBS="${QA_JOBS:-2}"; pids=()
for s in "${SS[@]}"; do for w in "${WS[@]}"; do
  ( env -u FITLOG_DATA_DIR -u QA_DB BASE="http://127.0.0.1:$PORT$BP" OUT="$OUT/lint-$s-$w" TAG="pre-$s" WIDTHS="$w" SCALES="$s" \
      timeout 2400 node tools/qa/speclint.mjs > "$OUT/lint-$s-$w.log" 2>&1; echo "rc=$?" >> "$OUT/lint-$s-$w.log" ) &
  pids+=($!)
  while [ "$(jobs -rp | wc -l)" -ge "$JOBS" ]; do sleep 2; done
done; done
wait "${pids[@]}" || true
for s in "${SS[@]}"; do for w in "${WS[@]}"; do
  log="$OUT/lint-$s-$w.log"
  if ! grep -q '^rc=0$' "$log" || ! grep -q 'TEMP_USER' "$log"; then echo "  qa:mobile ${s}% ${w}px → CRASHED"; tail -5 "$log"; fail=1; continue; fi
  n=$(grep -E '^[0-9]+ [0-9]+ ' "$log" | awk '{s+=$NF}END{print s+0}'); e=$(grep -c '^ERR' "$log" || true)
  echo "  qa:mobile ${s}% ${w}px → $n issue(s), $e route error(s)"; [ "$n" = 0 ] || fail=1
  # Scenario steps (REMIND/GUIDE/GYM2D/FOCUS…) drive phone-only controls; at ≥700px they may not exist → warning only.
  if [ "$e" != 0 ]; then if [ "$w" -lt 700 ]; then fail=1; else echo "    (warning: $e phone-only scenario step(s) not applicable at ${w}px)"; fi; fi
done; done
[ "$fail" = 0 ] || { echo "✖ qa:mobile not clean — deploy aborted (logs in $OUT)"; exit 1; }
echo "✔ predeploy checks passed"
