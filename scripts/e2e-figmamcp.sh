#!/bin/bash
# 1차 개발 끝에서 끝까지: FigmaMcp /products를 PSD 두 판과 대조한다 (dev-plan §5.5).
#   design 판 = Figma 기준값 → BLOCKED (실제 차이: 행 간격 · 카드 높이 · 칩 높이)
#   impl 판   = 구현 실측에 맞춘 PSD → 디자인 규칙 모두 PASS
# 사용: scripts/e2e-figmamcp.sh <FigmaMcp 저장소> [출력 폴더]
set -euo pipefail
REPO=$(cd "$1" && pwd); OUT=${2:-$(mktemp -d)}; HERE=$(cd "$(dirname "$0")/.." && pwd)
CLI="node $HERE/packages/cli/dist/main.js"
mkdir -p "$OUT"
for v in design impl; do
  psd="$OUT/products-$v.psd"
  node "$HERE/fixtures/figmamcp/make-psd.ts" "$psd" "$v" >/dev/null
  hash=$($CLI snapshot "$psd" | awk '/^contentHash/ {print $2}')
  sed -e "s|__REPO__|$REPO|" -e "s|__PSD__|$psd|" -e "s|__HASH__|$hash|" \
    "$HERE/fixtures/figmamcp/contract.template.yaml" > "$OUT/contract-$v.yaml"
  $CLI approve "$OUT/contract-$v.yaml" --approver e2e >/dev/null
  echo "== $v"
  set +e; $CLI verify "$OUT/contract-$v.yaml" --out "$OUT/runs-$v"; echo "exit $?"; set -e
done
