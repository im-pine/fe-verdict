#!/bin/bash
# 컨테이너 안: 설치 → DB 준비 → 빌드 → 실행 → 측정
set -euo pipefail
T0=$(date +%s); log(){ echo "[$(( $(date +%s)-T0 ))s] $*"; }
cp -r /src /app && cd /app
corepack enable >/dev/null 2>&1; export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
export DATABASE_URL="postgresql://postgres:spike@fv-pg:5432/figmamcp_test?schema=public" ADMIN_PASSWORD=spike-admin
log install; pnpm install --frozen-lockfile >/out/install.log 2>&1 || { tail -20 /out/install.log; exit 1; }
log db; PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION=yes pnpm exec prisma migrate reset --force >/out/db.log 2>&1; pnpm db:seed >>/out/db.log 2>&1 || { tail -20 /out/db.log; exit 1; }
log build; pnpm build >/out/build.log 2>&1 || { tail -30 /out/build.log; exit 1; }
log start; (pnpm start -p 3800 >/out/server.log 2>&1 &) ; for i in $(seq 60); do node -e "fetch('http://localhost:3800').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" && break; sleep 1; done
log measure; cp /spike/compare.mjs /app/fv-measure.mjs; OUT=/out node /app/fv-measure.mjs > /out/compare.log 2>&1 || { tail -30 /out/compare.log; exit 1; }
log done
