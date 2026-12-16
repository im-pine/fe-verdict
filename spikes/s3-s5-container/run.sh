#!/bin/bash
# 호스트: 대상 소스(커밋된 파일만) 추출 → 전용 네트워크 · 임시 DB → 측정 컨테이너 실행
set -euo pipefail
TARGET=$1; OUTDIR=$2; HERE=$(cd "$(dirname "$0")" && pwd)
SRC=$(mktemp -d); git -C "$TARGET" archive HEAD | tar -x -C "$SRC"   # node_modules · .env 등 미추적 파일 제외
mkdir -p "$OUTDIR"
docker network inspect fv-spike >/dev/null 2>&1 || docker network create fv-spike >/dev/null
docker rm -f fv-pg >/dev/null 2>&1 || true
docker run -d --name fv-pg --network fv-spike -e POSTGRES_PASSWORD=spike -e POSTGRES_DB=figmamcp_test postgres:16 >/dev/null
sleep 5
docker run --rm --network fv-spike --cpus 4 --memory 6g --ipc=host \
  -v "$SRC":/src:ro -v "$HERE":/spike:ro -v "$OUTDIR":/out \
  mcr.microsoft.com/playwright:v1.63.0-noble bash /spike/inner.sh
docker rm -f fv-pg >/dev/null; rm -rf "$SRC"
