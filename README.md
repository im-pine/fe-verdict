# fe-verdict

웹 프론트엔드 결과물이 승인된 디자인(Figma 등 여러 디자인 도구)·규칙·요구사항과 일치하는지 정적·동적으로 검증하고, 관측한 증거로 인수 가능 여부를 판정하는 도구.

- 핵심 검증: 디자인(Figma · 이미지 · PDF 시안 · 디자인 토큰 · 웹 시안 등)과 구현의 일치도, 스타일 코드 품질(하드코딩된 디자인 값, 겹쳐 쓰고 덮어쓴 스타일)
- 판정에 AI를 쓰지 않는다. 같은 입력이면 같은 판정이 나온다

## 현재 상태

1차 개발 완료(`dev`): PSD 디자인 원천으로 FigmaMcp `/products`를 끝에서 끝까지 검증한다([개발 계획](docs/tech/dev-plan.md) §5). 2차(Figma · 이미지 · DTCG · 렌더 어댑터 등)는 §4 확인 뒤.

개발 명령 (Node 24, pnpm 10): `pnpm install && pnpm build && pnpm lint && pnpm test`. 끝에서 끝까지(docker · FigmaMcp 필요): `scripts/e2e-figmamcp.sh <FigmaMcp 경로> [출력 폴더]`.

| 단계 | 문서 | 상태 |
|---|---|---|
| 1. 기획 | [PRD v0.2](docs/planning/prd.md) · [기능 지도](docs/planning/capability-map.md) · [대상 · fixture](docs/planning/target-and-fixtures.md) | 완료 |
| 2. 기능 명세 | [기능명세서](docs/spec/functional-spec/README.md) · [판정 · 데이터 모델](docs/spec/verdict-and-data.md) · [규칙 카탈로그](docs/spec/rule-catalog/README.md) · [규칙 설정](docs/spec/configuration.md) · [인수 시나리오](docs/spec/acceptance.md) · [결정 · 제안 모음](docs/spec/decisions.md) | 완료 (제안 항목 채택 2026-12-16, 스파이크 유래 보완은 제안) |
| 3. 기술 설계 | [방식 비교](docs/tech/category-approach.md) · [도구 구성](docs/tech/topology.md) · [디자인 원천](docs/tech/design-sources.md) · [스파이크](docs/tech/spikes/) · [테크스펙](docs/tech/tech-spec.md) · [개발 계획](docs/tech/dev-plan.md) | 문서 완료 — 확정 스택은 사용자 결정, 라이브러리 · 세부는 제안 |
| 4. 개발 | `packages/*` · [1차 범위 · 결과](docs/tech/dev-plan.md) §5 | 1차 완료 |

## 참고 자료

- [`docs/references/handoff-v0.1/`](docs/references/handoff-v0.1/) — 착수 전 작성된 PRD v0.1 · 검증 기준 설계 · 조사 노트 (**초안**, 원본 그대로 보관)
