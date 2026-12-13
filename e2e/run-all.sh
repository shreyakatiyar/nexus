#!/usr/bin/env bash
# Runs every browser suite, restarting the API before each so state-mutating suites start clean.
# Usage: start nothing yourself; this script launches `npm run dev` and stops it afterwards.
cd "$(dirname "$0")/.."
start() { npm run dev >/tmp/nexus-dev.log 2>&1 & DEV=$!; for i in $(seq 1 60); do curl -sf localhost:8080/api/v1/health >/dev/null && curl -sf localhost:5173 >/dev/null && return; sleep 1; done; echo "servers did not start"; exit 1; }
stop() { kill $DEV 2>/dev/null; sleep 1; }
for s in phase2 phase3 phase4 phase5 phase6 a11y responsive; do
  start; echo "== $s"; node e2e/$s.mjs 2>&1 | grep -E "FAIL|passed|clean|violations|[0-9]+/[0-9]+" | tail -8; stop
done
