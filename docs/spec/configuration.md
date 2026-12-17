---
status: 초안 (사용자 결정 반영 + 세부는 제안)
updated: 2026-12-17
scope: 2단계 보완 — 규칙 설정 모델 (ESLint식 수준 조정 · 범위 조정 · 덮어쓰기)
---

# 규칙 설정 모델

> **사용자 결정 (2026-12-17):** 하드코딩 판정은 **명세대로 기본 FAIL**(레이아웃 크기 width · height · max-width 포함)로 시작한다. 그리고 ESLint처럼 사용자가 판정 범위와 수준을 조정할 수 있게 한다. 예를 들어 레이아웃 크기까지 토큰을 만들지 않을 프로젝트는 그 부분을 **경고로 낮춘다**. 이 밖의 항목도 가변적으로 조정할 수 있게 한다.
> 이 문서는 그 결정을 기존 계약 모델(`rule-catalog/README.md` §4, `verdict-and-data.md` Contract)에 맞춰 펼친다. 결정 외의 세부는 **제안**이다.

## 1. 원칙

| # | 원칙 | 출처 |
|---|---|---|
| 1 | 기본값 = 명세의 기본 차단 수준 (엄격하게 시작) | 사용자 결정 |
| 2 | 사용자가 규칙 · 속성군 · 경로 단위로 수준과 범위를 조정 | 사용자 결정 |
| 3 | 조정은 **승인된 계약 안에서만** 효력. 구현 쪽(대상 저장소 · AI 에이전트)이 바꿀 수 없음 | 기존 F-TRU-01 · 08 · 09 · 12 |
| 4 | 기본값보다 **완화한 조정은 모두 보고서에 "기준 완화" 목록으로 표시** (판정을 읽는 사람이 알 수 있게) | 제안 |
| 5 | 같은 설정 → 같은 판정 (설정은 계약 내용 식별값에 포함) | 기존 F-TRU-17 |

## 2. 수준 (ESLint의 `error` · `warn` · `off`에 대응)

| 설정값 | 명세의 차단 수준 | 판정 영향 | 조정 조건 |
|---|---|---|---|
| `error` | 필수 | FAIL이면 BLOCKED | 올리는 것은 자유 |
| `warn` | 경고 | 보고만, 판정 영향 없음 | 필수 → 경고로 내리면 승인 기록 필요 (기존 규칙) |
| `off` | 선택(미실행) | 실행 안 함 | 기본이 선택인 규칙은 자유. **기본이 필수인 규칙을 끄는 것은 승인 기록 + 사유 필요**, 보고서 "기준 완화"에 표시 (제안 — 기존 "필수 규칙은 끌 수 없다"를 이 조건으로 바꿈) |

- 판정 순서(verdict-and-data §3)는 바뀌지 않는다. `warn`인 항목의 FAIL은 PENDING · BLOCKED를 만들지 않는다
- 입력 무결성 · 신뢰 규칙(F-TRU 필수 28개)은 `off` · `warn` 불가 (제안 — 우회 방지의 근거라서)

## 3. 조정 단위

| 단위 | 설정 위치 (제안) | 예 |
|---|---|---|
| 규칙 | `rules.<규칙 ID>.level` | `R-STY-05-01: warn` |
| 규칙 묶음 | `rules.<규칙 ID 접두>*.level` | `R-A11Y-*: warn` (와일드카드는 접두 일치만) |
| 속성군 (규칙을 가로질러) | `style.property_levels.<속성군>` | `layout_size: warn` → width · height(min/max) 위반은 **어느 STY 규칙에서 나왔든**(R-STY-02-01 · 02-02 · 02-03 · 05-01 …) 경고 |
| 규칙 안 하위 범위 | `rules.<ID>.params.<이름>.level` | 한 규칙에만 적용할 때 (예: 디자인 일치 규칙의 위치 · 크기 항목) |
| 판정 대상 속성 | `style.design_properties` (기존) | 속성군에 속성 추가 · 제거 |
| 면제 값 | `tokens.exemptions.<속성군>` (기존 — `layout_size`는 `spacing` 목록을 함께 씀) | `100%` · `1px` |
| 경로 · 화면 덮어쓰기 | `overrides[]` — `files`(glob) 또는 `routes` + 위 항목 | `src/app/admin/**`는 `R-STY-*: warn` |
| 허용오차 · 파라미터 | `rules.<ID>.params` (기존) | 위치 허용오차 1px → 2px |
| 프리셋 | `extends` | `fe-verdict:recommended`(기본 = 명세 기본값), `fe-verdict:strict`(경고까지 필수) |

### 적용 순서 (뒤가 이김)

1. 규칙 카탈로그 기본값
2. `extends` 프리셋 (나열 순서)
3. 계약 `rules`
4. `style.property_levels` — 해당 속성군 위반 결과에만, 규칙 수준을 덮음
5. `overrides[]` — 나열 순서, 더 뒤의 항목이 이김 (ESLint flat config와 같음)

- 한 위치가 여러 규칙에 걸려 1건으로 합쳐질 때(style.md: `px-[18px]` = R-STY-02-01 + R-STY-05-01)는 **합친 규칙들의 적용 수준 중 가장 높은 것**을 쓴다. 그래서 속성군 수준은 규칙을 가로질러 걸어야 의도대로 낮아진다
- 결과마다 **실제로 적용된 수준과 그 출처**(기본 · 프리셋 · 계약 · override 번호)를 기록한다 (F-TRU-26 실행 환경과 함께)
- 없는 규칙 ID · 없는 파라미터 · 잘못된 값은 계약 무효 → 입력 무결성 위반(BLOCKED)

## 4. 레이아웃 크기 예 (이번 결정)

STY 규칙의 위반은 속성군(functional-spec/style.md §2.2)으로 분류된다. 간격 · 크기 속성군을 둘로 나눠 수준을 따로 둘 수 있게 한다.

| 속성군 | 속성 | 기본 수준 |
|---|---|---|
| `color` | 색 관련 (§2.2) | `error` |
| `spacing` | padding · margin · gap · inset | `error` |
| `layout_size` | width · height (min/max 포함) | `error` (명세대로) |
| `typography` | font-family · size · weight · line-height · letter-spacing | `error` |
| `decoration` | radius · shadow · border/outline width · opacity · z-index | `error` |

레이아웃 크기 토큰을 만들지 않을 프로젝트의 계약:

```yaml
style:
  property_levels:
    layout_size: warn   # R-STY-02-01 · 02-02 · 02-03 · 05-01 등 width/height 위반 전부 경고. 승인 기록 필요, "기준 완화"에 표시
```

## 5. 설정 파일 (제안)

| 항목 | 내용 |
|---|---|
| 위치 | **기준 저장소**의 계약 파일 (대상 저장소 아님). 대상 저장소의 같은 이름 파일은 읽지 않음 |
| 형식 | YAML (주석 가능) — 계약 스키마의 일부. JSON Schema를 공개해 편집기 자동 완성 |
| 승인 | 계약 전체에 서명 ([`../tech/topology.md`](../tech/topology.md) §4 결정: 서명 승인). 설정 변경 = 계약 새 버전 |
| 확인 명령 | 적용 결과를 규칙별로 펼쳐 보여 주는 명령 (ESLint `--print-config`에 대응) |

## 6. 2단계 문서 반영 (이 PR에서 함께 수정)

| 문서 | 변경 |
|---|---|
| `rule-catalog/README.md` §4 | "필수 규칙은 끌 수 없다" → §2의 `off` 조건, `overrides` · `extends` · 하위 범위 수준 추가 (이 문서를 참조) |
| `functional-spec/style.md` §2.2 | 간격 · 크기 속성군을 `spacing` · `layout_size`로 나눔 |
| `rule-catalog/style.md` | R-STY-02-01~03에 속성군(`style.property_levels`) 수준 조정 표기, 합쳐진 위반의 수준 규칙 |
| `verdict-and-data.md` Contract · Result | Contract에 `extends` · `overrides`, Result에 "적용 수준 · 출처" |
| `decisions.md` §1 | 사용자 결정 추가 |
| 보고 (F-TRU-24) | "기준 완화" 목록 — 기능 명세 반영은 테크스펙 보고 형식에서 (후속) |
