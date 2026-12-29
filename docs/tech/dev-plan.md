---
status: 초안 (제안 — 사용자 확인 전)
updated: 2026-12-17
scope: 개발 작업을 PR 단위로 나눈 목록 · 의존 관계 · 병렬 묶음 · 착수 전 확인할 것
---

# 개발 계획 (3단계 3-5)

> 근거: [`tech-spec.md`](tech-spec.md)(패키지 · 인터페이스), [`../spec/functional-spec/README.md`](../spec/functional-spec/README.md)(기능 108개), [`../spec/acceptance.md`](../spec/acceptance.md)(인수 시나리오 · fixture).
> 원칙: PR 하나 = 검증 가능한 한 단위. 판정 코어를 먼저 만들고 엔진은 그 관측 형식에 맞춰 붙인다. 각 PR은 테스트를 함께 넣는다.

## 1. 단계와 PR 목록

### M0 기반 (순서대로)

| PR | 내용 | 완료 조건 |
|---|---|---|
| M0-1 | pnpm workspace · TypeScript strict · ESM · ESLint + Prettier · Vitest · 빈 패키지 골격(tech-spec §3) | `pnpm -r build` · `test` · `lint` 통과 |
| M0-2 | CI(GitHub Actions: lint · 타입 · 테스트 · 잠금 파일 검사) + 브랜치 보호의 CI 필수 조건 | PR에서 CI가 돌고 실패 시 머지 차단 |
| M0-3 | `container/` 실행 이미지 정의(Playwright 이미지 고정 태그 · `fonts-noto-cjk` · locale · 시간대) | 이미지 빌드 · 다이제스트 기록 |

### M1 판정 코어 (M0 뒤)

| PR | 내용 | 완료 조건 |
|---|---|---|
| M1-1 | `schema`: Contract · Rule · Reference · Run · Expectation · Result · Evidence · Waiver · DebtBaseline 타입과 `zod` 스키마, JSON Schema 내보내기 | 예시 계약 · 결과가 스키마 통과 |
| M1-2 | `core.judge()` 순수 함수: 개별 상태 → 전체 판정, 상쇄 금지, NOT_RUN 채움, 부채 · 예외 · 만료 | `acceptance.md` AS-01~63을 입력/기대 판정 표(golden)로 전부 통과 |
| M1-3 | 규칙 설정 해석(`configuration.md`): 기본 → extends → rules → property_levels → overrides, "기준 완화" 표시, `fe-verdict config print` | 설정 조합 표 테스트 |

### M2 기록 · 승인 · CLI (M1 뒤, M3 · M6와 병렬)

| PR | 내용 | 완료 조건 |
|---|---|---|
| M2-1 | `store`: 추가 전용 실행 기록 · 정규화 JSON 해시 · 기준 저장소 | 같은 입력 → 같은 해시, 기존 기록 변경 거부 |
| M2-2 | 서명 승인(계약 · 기준 · 예외): 키 보관 방식은 착수 전 확인(§4) | 미서명 · 변조 계약 → BLOCKED |
| M2-3 | `orchestrator`: 계약 → 예상 검사 목록 펼치기 · 엔진 호출 · 완전성 대조(결과 없는 검사 = NOT_RUN) · 실행 환경 기록 연결 | 가짜 엔진으로 누락 검사 → NOT_RUN |
| M2-4 | `cli` 골격: `verify` · `approve` · `snapshot` · `report` · `config` | 빈 계약으로 끝까지 실행 → 판정 파일 생성 |

### M3 대상 실행 엔진 (M1 뒤)

| PR | 내용 | 완료 조건 |
|---|---|---|
| M3-1 | `engine-target` 컨테이너 실행: `git archive` 추출 · `target.runtime` 환경 변수 · 보조 서비스(임시 DB) · 설치 · 빌드 · 기동 | FigmaMcp 고정 revision이 컨테이너에서 기동 (S-5 재현) |
| M3-2 | 측정 단계 네트워크 차단 | 측정 중 외부 요청 실패를 테스트로 확인 (S-5 미확인 항목) |
| M3-3 | 실행 환경 기록(F-TRU-26): 이미지 다이제스트 · CPU 아키텍처 · 브라우저 · 로드 글꼴 | 환경 불일치 → ERROR |

### M4 스타일 정적 엔진 (M3 뒤)

| PR | 내용 | 완료 조건 |
|---|---|---|
| M4-1 | 대상 Tailwind 로드(S-2) · 클래스 위치 · 후보 해석 | S-2 fixture 32/32 위치 |
| M4-2 | 하드코딩 F-STY-01~05 · 토큰 제안 06 · 07 | FX-DEF-13 · 14 · 22~25, FX-OK-03 |
| M4-3 | 참조 · 겹쳐쓰기 정적 규칙(F-STY-08 · 11 · 12 · 13 · 15) | 해당 FX-DEF · FX-OK |

### M5 렌더 엔진 (M3 뒤, M4와 병렬)

| PR | 내용 | 완료 조건 |
|---|---|---|
| M5-1 | `engine-render` 기반: 렌더 고정 조건 · 화면 목록(F-SITE) · 캡처 | 2회 실행 캡처 해시 일치 (S-5) |
| M5-2 | 캐스케이드 승자 계산(S-3) → F-STY-09 · 11-03 · 13-02 · 14 | 계산값 대조 일치, FX-DEF-19 · 23 |
| M5-3 | 접근성(axe-core) · 반응형 · 기능 시나리오(F-A11Y · F-RES · F-FUN) | 해당 AS 시나리오 |

### M6 디자인 원천 (M1 뒤, M2 · M3와 병렬 — M6-4만 M5-1 뒤)

| PR | 내용 | 완료 조건 |
|---|---|---|
| M6-1 | `design-core`: 디자인 스냅샷 형식 · 정규화(단위 · 색 · 글자 · 좌표) · 능력 표시 · 해시 · 변경 감지 | 같은 원천 → 같은 해시 |
| M6-2 | `adapter-dtcg` (DTCG 2025.10) · `adapter-image` (PNG · PDF) | 예시 토큰 파일 · 시안 이미지 → 스냅샷 |
| M6-3 | `adapter-figma` (REST, 토큰 파일 인증, 잠긴 파일 ERROR + 안내) | **내보내기 가능한 Figma 파일 필요** (S-1 ①) |
| M6-4 | `adapter-render` (웹 시안 URL → `engine-render` 재사용) | 시안 URL → 스냅샷 |

### M7 디자인 일치 규칙 (M5 · M6 뒤)

| PR | 내용 | 완료 조건 |
|---|---|---|
| M7-1 | 매핑 · 요소 존재 · 문구(F-DES-01~05) | FX-DEF-05 등 |
| M7-2 | 위치 · 크기 · 간격 · 글자 · 색(F-DES-06~09), 연쇄 묶음 | S-1 대조 결과 재현(FigmaMcp `/products` 실제 차이 3개) |
| M7-3 | 이미지 비교(`pixelmatch`) · 상태 · 기준 고정(F-DES-10~16) | 해당 AS 시나리오 |

### M8 보고 · 마무리

| PR | 내용 | 완료 조건 |
|---|---|---|
| M8-1 | `report`: 기계 판독 결과 · HTML 보고 · 마스킹 | 결과 파일 스키마 통과, 보고서 렌더 |
| M8-2 | 남은 TRU · COR 기능, 우회 방지 fixture(FX-BYP) | AS 전체 통과 |
| M8-3 | FigmaMcp 고정 revision 통합 실행 · 결정성(2회 실행 결과 바이트 일치) | 인수 보고 |

## 2. 의존 관계 · 병렬 묶음

| 묶음 | 함께 진행 | 앞선 조건 |
|---|---|---|
| A | M0 | — |
| B | M1 | A |
| C | M2 · M3 · M6-1 · M6-2 | B |
| D | M4 · M5 · M6-3 | M3 (M6-3은 Figma 파일 조건) |
| D' | M6-4 | M5-1 (`engine-render` 재사용) |
| E | M7 | M5 · M6 |
| F | M8 | E (M8-1은 B 뒤 언제든) |

병렬 작업은 `git worktree` + 서브에이전트로 나누고, 결과 diff는 직접 검토한 뒤 PR로 올린다.

## 3. 테스트 · 인수 기준

- 판정 코어: `acceptance.md` 인수 시나리오를 golden 표로 옮겨 항상 통과
- 엔진: fixture 대상(작은 Next.js · Tailwind 앱 + 결함 주입판)으로 관측 결과 고정
- 결정성: 같은 입력 2회 실행 → 결과 파일 바이트 일치
- 스파이크 재현: S-2(32/32 위치) · S-3(계산값 일치) · S-5(캡처 해시) · S-1(실제 차이 3개)을 회귀 테스트로

## 4. 착수 전 사용자 확인 (main 머지 전 총정리 때)

| # | 확인 | 상태 |
|---|---|---|
| 1 | 테크스펙 §2 런타임 · §4 라이브러리 후보 | 제안 |
| 2 | 서명 키 보관 방식 (SSH 서명 / 키체인 + Ed25519) | 미정 — 비교 필요 |
| 3 | 스파이크 유래 명세 보완 (#30 · #31: 기준 모순 REVIEW_REQUIRED, 위치 연쇄, `text_width`, 원천 접근 거부, 허용 정책 예) | 제안 |
| 4 | Figma 연결: MVP 토큰 파일 · 로그인은 후속 | 제안 |
| 5 | M6-3용 내보내기 가능한 Figma 파일 (FigmaMcp 파일은 요금제 변경으로 잠김) | 사용자 조치 필요 |
| 6 | `acceptance.md` §6 쟁점 · 이 개발 계획 | 제안 |

## 5. 1차 개발 범위 (2026-12-17)

> 사용자 지시 (2026-12-17): "Figma는 지금 연결하기 어려우니까 psd파일을 가정하고 만들어서 테스팅", "1차 개발이 완료될 때까지 알아서 진행". 아래 범위와 §4의 남은 확인 항목에 대한 선택은 이 지시에 따른 **작업 세션의 판단**이며 사용자 결정이 아니다. 바꾸기 쉬운 쪽으로 고른다.

### 5.1 목표

첫 대상(FigmaMcp `/products`, 1440)을 **PSD 디자인 원천**과 대조해, 하나의 명령으로 `판정 + 결과 파일 + HTML 보고`가 나오는 끝에서 끝까지의 최소 흐름. S-1에서 찾은 실제 차이 3개(행 간격 · 카드 높이 · 칩 높이)를 도구가 다시 찾아야 한다.

PSD는 1차 시험용 원천이며 MVP 어댑터 결정([`design-sources.md`](design-sources.md) §9: Figma + 이미지 · PDF + DTCG + 렌더)을 바꾸지 않는다. MVP 어댑터는 2차에서 만든다.

### 5.2 포함

| 묶음 | 내용 | 대응 |
|---|---|---|
| 기반 | workspace · TS strict · lint · test · CI | M0-1 · M0-2 |
| 판정 | `schema`(1차에 쓰는 개체만) · `core.judge()` · 규칙 설정 해석(수준 · 와일드카드) | M1-1 · M1-2 · M1-3 일부 |
| 디자인 원천 | `design-core` + **`adapter-psd`** (ag-psd: 레이어 경계 · 글자 스타일 · 단색 채우기 · 반경). PSD fixture는 S-1 기준값으로 생성 | M6-1 · PSD는 §1에 없던 어댑터 (Figma 대체) |
| 실행 · 측정 | `engine-target`(컨테이너 기동, S-5) · `engine-render`(매핑 요소 측정) | M3-1 · M5-1 일부 |
| 규칙 | 디자인 일치 R-DES-06(위치 · 크기) · 07(간격) · 08(글자) · 09(색 · 반경) · 스타일 하드코딩 R-STY-01~05(대상 Tailwind, S-2) | M7-2 · M4-1 · M4-2 일부 |
| 기록 · 승인 | 계약 내용 해시 · Ed25519 서명 승인(키 파일, 권한 600) · 실행 기록 | M2-1 · M2-2 일부 |
| 진입 · 보고 | `orchestrator` · `cli verify | approve` · 결과 JSON · HTML 보고 | M2-3 · M2-4 · M8-1 일부 |

### 5.3 빼는 것 (2차 이후)

Figma · 이미지 · DTCG · 렌더 어댑터, 캐스케이드 덮어쓰기 규칙(S-3), 접근성 · 반응형 · 기능 · 사이트 탐색, 부채 기준 · 예외의 승인 흐름(판정 코어는 지원), 측정 단계 네트워크 차단, 이미지 비교.

### 5.4 1차에서 임시로 고른 것 (§4 항목, 작업 세션 판단)

| §4 | 1차 선택 | 이유 |
|---|---|---|
| 1 라이브러리 | 테크스펙 §4 제안대로 + `ag-psd` | 제안 그대로가 되돌리기 쉬움 |
| 2 서명 키 | Ed25519 키 파일(`~/.config/fe-verdict/`, 권한 600) | 외부 도구 없이 `node:crypto`로 됨. 키체인 · SSH 서명 비교는 후속 |
| 3 명세 보완 제안 | 1차 규칙에 쓰는 것만 구현(글자 상자 측정, 간격 독립 판정, 위치 연쇄 표시) | S-1 재현에 필요 |
| 4 Figma 연결 | 1차에서 쓰지 않음 | PSD로 대체 |

### 5.5 완료 기준

- `pnpm -r build` · `lint` · `test` 통과, CI 통과
- `fe-verdict verify` 한 번으로 FigmaMcp `/products` vs PSD → BLOCKED, 근본 원인 3개를 포함한 FAIL과 증거, 2회 실행 판정 동일
- 정상 fixture(PSD를 구현에 맞춘 판)는 디자인 규칙이 모두 PASS
- 디자인 판 PSD의 칩 높이는 S-1 값(41 · 43)을 그대로 둔다. 기준 모순(R-DES-06-03, REVIEW_REQUIRED)은 1차에 구현하지 않으므로 칩 높이는 구현 FAIL로만 나온다

### 5.6 결과 (2026-12-18, `dev` 61384b3 기준)

| 완료 기준 | 결과 |
|---|---|
| build · lint · test · CI | 통과 (테스트 80개, PR #36~#41 CI 통과) |
| 디자인 판 PSD → BLOCKED, 실제 차이 3개 | BLOCKED. 필수 946개 중 FAIL 115 (디자인 55 · 스타일 60). 행 간격 56→48(R-DES-07-01, 8쌍) · 카드 높이 404.5→399.98(R-DES-06-02, 12개) · 칩 높이 43→40(R-DES-06-02) 모두 원인으로 나옴. 글자 폭 차이 3건(설명 · 개수 · 칩 5)도 S-1과 같이 FAIL |
| 2회 실행 판정 동일 | 판정 · 결과 963건 · 캡처 해시 모두 같음 |
| 구현 판 PSD → 디자인 규칙 모두 PASS | 디자인 규칙 비통과 0. 스타일 규칙을 끈 계약(R-STY off)은 APPROVED(필수 141개 PASS). 스타일 규칙까지 켜면 FigmaMcp의 실제 하드코딩 60건으로 BLOCKED |
| 승인 무결성 | 승인 뒤 계약을 바꾸면 "승인 후 계약 내용이 바뀜"으로 BLOCKED |

남은 것 (2차 이후):

- M0-2의 브랜치 보호 CI 필수 조건: 저장소에 브랜치 보호 · rulesets가 없음 (설정은 사용자 확인 필요)
- M0-3 실행 이미지 정의(`fonts-noto-cjk` 등): 1차는 Playwright 공식 이미지를 그대로 씀
- 측정 단계 네트워크 차단(M3-2), 스타일 수집 fixture 회귀 테스트(작은 Tailwind 앱), 렌더 글꼴의 가변 글꼴 이름(`Noto Sans KR Thin`)은 앞부분 일치로 판정 중
