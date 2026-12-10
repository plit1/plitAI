#!/usr/bin/env bash
# 성능 점검: 전용 DB(plit_perf_test) 생성 → 마이그레이션 → 기본 시드 → 대용량 시드(perf/seed.sql) → API 기동 → autocannon 측정.
# 사용: cd apps/api && pnpm build && perf/run.sh [--reuse-db] [--duration 15] [--connections 20]
# 운영·스테이징 DB 에는 절대 사용하지 않는다 (DB 이름에 test 필수, localhost 전용).
set -euo pipefail
cd "$(dirname "$0")/.."
PGURL_BASE=${PGURL_BASE:-postgresql://plit:plit@localhost:5432}
DB=${PERF_DB:-plit_perf_test}
PORT=${PERF_PORT:-4100}
DURATION=15; CONN=20; REUSE=0
while [ $# -gt 0 ]; do case "$1" in
  --reuse-db) REUSE=1;; --duration) DURATION=$2; shift;; --connections) CONN=$2; shift;; *) echo "unknown $1"; exit 1;; esac; shift; done
case "$DB" in *test*) ;; *) echo "DB 이름에 test 가 없어 거부: $DB"; exit 1;; esac
case "$PGURL_BASE" in *localhost*|*127.0.0.1*) ;; *) echo "localhost DB 만 허용"; exit 1;; esac
export DATABASE_URL="$PGURL_BASE/$DB"
OUT=${PERF_OUT:-perf/results}; mkdir -p "$OUT"

if [ $REUSE = 0 ]; then
  psql "$PGURL_BASE/postgres" -qc "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"
  npx prisma migrate deploy >/dev/null
  node dist/seed/seed.js
  PWHASH=$(node -e "console.log(require('bcryptjs').hashSync('Perf-test-2026',10))")
  SECONDS=0; psql "$DATABASE_URL" -q -v pwhash="$PWHASH" -f perf/seed.sql; echo "bulk seed ${SECONDS}s"
fi

# API 기동 (NODE_ENV=test: IP 단위 요청 제한만 우회. 경쟁 집계 캐시는 운영 기본값 30초로 켬)
NODE_ENV=test COMPETITION_CACHE_SEC=30 PORT=$PORT JWT_ACCESS_SECRET=perf-only-not-a-secret-0123456789abcdef PAYMENT_PROVIDER=MOCK REWARDS_LIVE=false \
  APP_ORIGIN=http://localhost:3000 node dist/main.js > "$OUT/api.log" 2>&1 &
API_PID=$!
trap 'kill $API_PID 2>/dev/null || true' EXIT
for i in $(seq 1 60); do curl -sf "http://localhost:$PORT/api/v1/health" >/dev/null && break; sleep 0.5; done

node perf/bench.mjs "http://localhost:$PORT/api/v1" "$DURATION" "$CONN" | tee "$OUT/summary.txt"
