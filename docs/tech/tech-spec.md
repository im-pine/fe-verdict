---
status: 초안 — S-1(부분) · S-2 · S-3 · S-5 · 설정 모델 · 디자인 원천 반영 (라이브러리는 제안)
updated: 2026-12-17
scope: 3단계 3-4 — 확정 스택, 패키지 구조, 외부 라이브러리, 인터페이스, 신뢰 경계, 테스트 전략
---

# 테크스펙

> 기술 결정은 [`category-approach.md`](category-approach.md) §7과 [`topology.md`](topology.md) §5에 기록한 사용자 결정을 따른다. 이 문서는 그 결정을 **구현 단위**로 펼친다.
> 표기: **결정** = 사용자 결정 · **제안** = 추천(사용자 확인 전) · **스파이크 대기** = `spikes/` 결과로 정함.

## 1. 확정 스택 (사용자 결정, 2026-12-16)

| 항목 | 결정 |
|---|---|
| 구현 언어 | TypeScript 단일 (Node 런타임) |
| 구성 | T3 — 판정 코어 + 엔진, 하나의 명령 진입점 |
| 제공 형태 (MVP) | CLI + 기계 판독 결과 + 사람용 보고(HTML) |
| 승인 수단 | 서명 (키는 AI 에이전트 실행 환경 밖) |
| 브라우저 | Chromium만 (MVP) |
| 디자인 원천 | 어댑터 → 공통 형식(디자인 스냅샷). MVP 어댑터 = Figma · 이미지/PDF 시안 · DTCG 토큰 파일 · 렌더 기준(웹 시안 URL). 토큰은 자동 수집 (2026-12-17, 플러그인 내보내기 결정 대체 — `design-sources.md`) |
| 격리 | 컨테이너 |

## 2. 런타임 · 저장소 기반 (제안)

| 항목 | 제안 | 이유 | 대안 |
|---|---|---|---|
| Node | 24 LTS 고정 (`engines` + 컨테이너 이미지) | 첫 대상이 Node ≥ 24 요구 · LTS | 22 LTS |
| TypeScript | 6.0 `strict` + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes` (1차 개발에서 5.x → 6.0.3으로 변경: 최신 7은 `typescript-eslint` 8.76의 peer `<6.1.0` 밖) | 판정 코어 결정성 · 타입 안정 | 5.x |
| 모듈 | ESM 전용 | Node 24 · 대상 Tailwind 패키지가 ESM | CJS 병행 (불필요) |
| 패키지 관리 | pnpm 워크스페이스 (모노레포) | 패키지 경계 · 잠금 파일 · 엄격한 의존성 | npm 워크스페이스 |
| 빌드 | `tsc` 프로젝트 참조 (번들러 없음) | 의존성 최소, 소스 위치 그대로 | tsdown · tsup |
| 테스트 | Vitest | ESM · TS 기본 지원 · 빠름 | node:test |
| 린트 · 형식 | ESLint (typescript-eslint) + Prettier | 표준 | Biome |

## 3. 패키지 구조 (제안)

| 패키지 | 역할 | 실행 위치 | 주요 의존 |
|---|---|---|---|
| `@fe-verdict/schema` | 계약 · 결과 · 증거 · 예외 · 스냅샷의 타입과 스키마 (2단계 논리 모델) | 어디서나 | 스키마 검증 라이브러리 |
| `@fe-verdict/core` | 판정 코어 — **순수 함수**: 계약 + 결과 + 예외 + 부채 기준 + 시각 → 판정. 입출력 없음 | 호스트 | `schema`만 |
| `@fe-verdict/store` | 추가 전용 실행 기록 · 내용 해시 · 서명 검증 · 기준 저장소 | 호스트 | node:crypto |
| `@fe-verdict/orchestrator` | 예상 검사 목록 펼치기 · 엔진 호출 · 완전성 대조 · 실행 환경 기록 | 호스트 | 엔진 인터페이스 |
| `@fe-verdict/engine-static` | 소스 · 라우트 해석 (대상 코드 실행 없음) | 호스트 | 소스 파서 |
| `@fe-verdict/engine-target` | 설치 · 빌드 · 타입 · lint · **스타일 해석(대상 Tailwind)** · 서버 실행 | 컨테이너 | 대상 의존성(동적 로드) |
| `@fe-verdict/engine-render` | 브라우저 실측 · 캐스케이드 · 접근성 · 캡처 · 이미지 비교 · 링크 탐색 | 컨테이너 | Playwright · axe-core · 이미지 비교 |
| `@fe-verdict/design-core` | 어댑터 인터페이스 · 정규화(단위 · 색 · 글자 · 좌표) · 능력 계산 · 해시 · 변경 감지 | 호스트 | `schema` |
| `@fe-verdict/adapter-figma` · `-image` · `-dtcg` · `-render` (MVP) | 원천별 수집 · 디자인 스냅샷 변환. 렌더 어댑터는 `engine-render` 재사용 | 호스트 (렌더는 컨테이너) | fetch · `pdfjs-dist` · DTCG 파서 |
| `@fe-verdict/report` | 기계 판독 결과 · HTML 보고 생성 · 마스킹 | 호스트 | 템플릿 |
| `@fe-verdict/cli` | 명령 진입점 (`verify` · `approve` · `snapshot` · `report` …) | 호스트 | CLI 라이브러리 |
| `container/` | 실행 이미지 정의 (Node · Chromium · 글꼴 · locale · 시간대) | — | — |

- 의존 방향: `cli → orchestrator → (engine-*, store, adapter-*) → schema`, `adapter-* → design-core → schema`(어댑터가 design-core 인터페이스를 구현), `adapter-render → engine-render`. 계약의 원천 종류로 어댑터를 고르고 부르는 쪽은 orchestrator, `orchestrator → core → schema`. **core는 엔진 · 저장소를 모른다**
- 엔진은 "관측 결과"만 돌려준다. 상태(PASS/FAIL …) 부여는 core만 한다

## 4. 외부 라이브러리 (제안 — 사용자 확인 대상)

원칙: **최소 의존성 · 버전 고정 · 잠금 파일 · 대상의 도구는 도구 의존성으로 넣지 않음**(대상 트리에서 동적 로드).

| 영역 | 후보 (최신 확인 2026-12-16) | 상태 | 이유 · 비고 | 대안 |
|---|---|---|---|---|
| 브라우저 | `playwright` 1.66 (라이브러리, 테스트 러너 아님) — 실행 이미지 태그와 같은 버전으로 고정 (스파이크는 1.63 이미지, 올리면 S-3 · S-5 재확인) | 제안 | Chromium 실행 · 화면 크기 · DPR · CDP 세션 · 대기 | puppeteer |
| 캐스케이드 | CDP `CSS.getMatchedStylesForNode` (Playwright CDP 세션) + **도구가 승자 계산** | S-3 확인 | 라이브러리 없음. 계산값 대조 3,656/3,656 일치. 논리→물리 속성 변환 필수 | — |
| 접근성 | `axe-core` 4.14 | 제안 | 사실상 표준 규칙 · "판단 불가" 구분 | — |
| 이미지 비교 | `pixelmatch` 8 + `pngjs` 7 | 제안 (S-1에서 요소 대조 경로 확인, 이미지 차이 비교는 개발 첫 단계 테스트) | 순수 JS · 결정적 | `odiff-bin` · `sharp` |
| 대상 Tailwind | **대상의** `@tailwindcss/node`(`compile` · `__unstable__loadDesignSystem`) · `@tailwindcss/oxide`(`Scanner`) | S-2 확인 | 도구 의존성 아님. 대상 트리에서 직접 → 통합 패키지 경유로 찾아 로드. `__unstable__` API라 대상 버전별 어댑터 + 버전 기록 | — |
| 소스 파서 (TS/JSX) | `oxc-parser` 0.16x | 제안 | 클래스 위치는 대상 스캐너가 담당(S-2) → 파서는 인라인 `style={{}}` · 문자열 조합 클래스 · 억제 주석만. 타입 정보 불필요라 빠른 oxc | `typescript` · `@babel/parser` |
| CSS 파서 | `postcss` 8.5 | 제안 | 위치 보존 · 생태계 | `lightningcss` |
| 스키마 검증 | `zod` 4.x | 제안 | TS 타입 추론 + JSON Schema 내보내기(AI 에이전트용 결과 형식 공개) | `valibot` · `ajv` |
| 계약 파일 | `yaml` 2.x | 제안 | 사람이 쓰는 계약 · 주석 보존 | JSON만 |
| 정규화 JSON | `canonicalize` (RFC 8785) | 제안 | 내용 해시의 결정성 | 자체 구현 |
| 해시 · 서명 | `node:crypto` (SHA-256 · Ed25519) | 제안 | 표준 라이브러리 | — |
| 서명 키 보관 | 운영체제 키체인 + 사람 인증 | **미정** — 방식 비교 필요 (§6) | | |
| 사이트맵 | `fast-xml-parser` 5.x | 제안 | 가벼움 | — |
| 파일 목록 | `tinyglobby` | 제안 | 가벼움 · 결정적 정렬은 직접 | `fast-glob` |
| CLI | `commander` 15 | 제안 | 안정 · 단순 | `citty` · `clipanion` |
| 컨테이너 제어 | Docker CLI 하위 프로세스 | S-5 확인 | 의존성 없음. 실행 이미지 `mcr.microsoft.com/playwright` 고정 태그 + `fonts-noto-cjk` | `dockerode` |
| HTML 보고 | `preact` + `preact-render-to-string` (정적 생성) + 작은 클라이언트 스크립트 | 제안 | 같은 언어 · 타입 공유, 작음 | 템플릿 문자열 |
| Figma REST 타입 | `@figma/rest-api-spec` | 제안 | 공식 타입 | — |
| PDF 시안 | `pdfjs-dist` | 제안 | PDF 페이지를 래스터로 (L1 원천) | Chromium 렌더 |
| DTCG 토큰 | 자체 파서 (DTCG 2025.10 스키마) + `zod` | 제안 | 형식이 단순 · 안정판 | `style-dictionary` |
| 원천 인증 정보 | MVP: 파일(`~/.config/fe-verdict/`, 권한 600) · 후속: 운영체제 키체인 | 제안 | S-1에서 저장소 밖 파일(권한 600)에 둔 토큰으로 REST 인증 확인, 키체인은 OS별 대응 필요 | — |

## 4.1 규칙 설정 (제안 — ESLint식, `docs/spec/configuration.md`)

| 항목 | 제안 |
|---|---|
| 해석 | `@fe-verdict/schema`에서 계약 YAML → 스키마 검증 → **적용 순서대로 펼친 설정**(기본 → `extends` → `rules` → `style.property_levels` → `overrides`)을 순수 함수로 계산 |
| 결과 기록 | 결과마다 적용 수준과 출처를 붙임 → 보고서 "기준 완화" 목록 |
| 경로 일치 | `overrides[].files` glob 일치는 `picomatch` (결정적, 의존성 작음) |
| 프리셋 | `fe-verdict:recommended` · `strict`는 도구 패키지에 데이터로 포함, 규칙 버전과 함께 버전 관리 |
| 확인 명령 | `fe-verdict config print` — 펼친 설정 출력 |
| 추가 라이브러리 | `picomatch` (제안) 외 없음 |

## 5. 인터페이스 (제안 — 2단계 논리 모델을 옮김)

```ts
// 엔진 공통: 관측만 돌려줌 (상태 없음)
interface Engine<TTask, TObservation> {
  id: "static" | "target" | "render";
  run(task: TTask, env: RunEnv): Promise<EngineOutput<TObservation>>;
}
interface EngineOutput<T> {
  observations: T[];              // 규칙 ID · 결과 단위 · 위치 · 실측값 · 증거 참조
  executed: CheckKey[];           // 실제 실행한 검사 (완전성 대조용)
  errors: EngineError[];          // 실행 실패 (ERROR/NOT_RUN 근거)
  environment: EnvRecord;         // 도구 · 대상 · 브라우저 · 글꼴 · 이미지 해시
}
// 판정 코어: 순수 함수
function judge(input: {
  contract: Contract; expected: CheckKey[]; observations: Observation[];
  waivers: Waiver[]; debtBaseline: DebtBaseline; now: Instant;
}): Verdict;
```

- `CheckKey` = 규칙 ID × 결과 단위(화면 조합 · 소스 위치 · 시나리오 단계 · 실행 전체)
- 같은 입력 → 같은 `Verdict` (시각도 입력으로 받음)

## 6. 신뢰 경계 · 격리 (결정 + 제안)

| 경계 | 내용 |
|---|---|
| 호스트 ↔ 컨테이너 | 대상 설치 · 빌드 · 서버 · 브라우저는 컨테이너 안. 서명 키 · Figma 토큰 · 기준 저장소는 **컨테이너에 넣지 않음** |
| 디자인 원천 인증 | Figma: 읽기 전용 토큰 파일(`~/.config/fe-verdict/figma-token`, 권한 600 — 저장소 밖, 값은 로그 · 결과에 남기지 않음). 만료(최대 90일) 전 안내. Figma MCP는 쓰지 않음 (월 호출 한도, S-1) |
| 컨테이너 네트워크 | 설치 · 빌드 단계만 허용(패키지 · 웹 글꼴 다운로드), 측정 단계는 차단 — **S-5에서 차단은 미확인**, 개발 첫 단계에서 검증 |
| 보조 서비스 | 대상이 요구하는 DB 등은 계약에 선언 → 실행마다 새 컨테이너 · 전용 네트워크, 끝나면 삭제. 사용자의 기존 DB는 쓰지 않음 (S-5) |
| 측정 순서 | 캐스케이드 분석은 측정용 주입 스타일 없는 페이지, 캡처는 별도 페이지 (S-3) |
| 소스 입력 | `git archive`로 커밋된 파일만 추출 (미추적 · 무시 파일 제외), revision 해시 기록 |
| 승인 | 계약 · 기준 · 예외는 서명된 것만 효력. 키 보관 방식 후보: SSH 서명(`ssh-keygen -Y sign`, 키체인 · 하드웨어 키) / 운영체제 키체인 + Ed25519 — **비교 후 확인 필요** |
| 대상 도구 로드 | 대상 Tailwind 등은 컨테이너 안에서만 로드 (대상 의존성 = 신뢰하지 않는 코드) |

## 7. 테스트 전략 (제안)

| 층 | 방법 |
|---|---|
| 판정 코어 | 단위 테스트 — `acceptance.md` AS-01~63을 입력/기대 판정 표로 그대로 옮김 (golden) |
| 엔진 | fixture 대상(작은 Next.js · Tailwind 앱 + 결함 주입판 FX-NEW)으로 관측 결과 고정 |
| 결정성 | 같은 입력 2회 실행 → 결과 파일 바이트 일치 |
| 첫 대상 | FigmaMcp 고정 revision으로 통합 실행 |
| 자기 검사 | 도구 저장소도 lint · 타입 검사 · 의존성 잠금 검사 |

## 8. 스파이크 대기 항목

| 절 | 대기 | 스파이크 |
|---|---|---|
| ~~§4 대상 Tailwind~~ | 완료 → `spikes/s2-tailwind.md` | S-2 |
| ~~§4 캐스케이드~~ | 완료 → `spikes/s3-cascade.md` | S-3 |
| ~~§4 컨테이너~~ | 완료 → `spikes/s5-container.md` (네트워크 차단 · 아키텍처 간 픽셀은 미확인) | S-5 |
| ~~요소 · 속성 대조~~ | 완료 → `spikes/s1-figma.md` ② (FigmaMcp `/products`, 75항목, 근본 원인 3개) | S-1 |
| §4 이미지 비교 (`pixelmatch`) | 대조 경로는 확인, 이미지 차이 비교는 개발 첫 단계 테스트로 | 개발 |
| Figma 어댑터 (REST → 디자인 스냅샷) | 대상 파일 잠김(403)으로 대기. Free/Starter에서 REST `boundVariables`로 토큰 이름 취득 · REST 자간 단위 · OAuth PKCE | S-1 ① (내보내기 되는 Figma 파일 필요) |
| 그 밖 원천 | `design-sources.md` §10의 미확인 항목 (S-1에서 확인한 잠긴 파일 항목 제외, MVP 밖 원천은 해당 단계에서) | — |

## 9. 스파이크에서 나온 명세 보완 (2단계 문서 반영: 1 = #25, 2~10 = #30 · 후속 — 1 외에는 제안, 사용자 확인 전)

| # | 보완 | 근거 | 반영 위치 |
|---|---|---|---|
| 1 | 하드코딩 판정의 레이아웃 크기 — **사용자 결정 (2026-12-17): 명세대로 기본 FAIL, `style.property_levels.layout_size`로 경고까지 낮출 수 있음** (PR #25 반영 완료) | S-2: 임의값 179건 중 대다수가 레이아웃 치수 | 반영 완료: configuration · style §2.2 |
| 2 | 기본 팔레트 예외 목록 (`white` · `black` · `transparent` · `current`) 계약 설정 | S-2: `bg-black/50` 오버레이 | 규칙 카탈로그 STY |
| 3 | 겹쳐쓰기 허용: 변형(반응형 · 상태) 덮어쓰기 · Tailwind 의도 조합(`transition-*` + `duration-*` 등) · 프레임워크 생성 인라인(`next/image`) | S-3 분류 | 규칙 카탈로그 STY 겹쳐쓰기 |
| 4 | 계약 `target.runtime`에 단계별 환경 변수 · 보조 서비스 선언 | S-5: `postinstall`이 DB URL 요구, DB 필요 | 판정 · 데이터 모델 Contract |
| 5 | 기준 이미지에 실행 이미지 다이제스트 · CPU 아키텍처 기록, 같은 아키텍처끼리만 비교 | S-5 미확인 항목 대비 | 판정 · 데이터 모델 · TRU-26 |
| 6 | 위치는 부모 · 앞 형제 기준 간격을 먼저 판정하고, 절대 위치 차이는 원인 요소의 연쇄로 묶음 | S-1: 실제 차이 3개가 FAIL 13개로 번짐 | 기능명세 DES-06 · 07 · 연쇄 허용 |
| 7 | 간격(요소 사이 거리)을 요소 크기 · 위치와 별도 항목으로 판정 | S-1: 열 간격 26 → 24가 요소별 허용오차 안으로 숨음 | 기능명세 DES-07 |
| 8 | 글자 노드: 가로는 글자 상자, 세로는 줄 상자로 측정. 글자 폭은 비율 허용오차 또는 정상 차이 실측 후 승인 | S-1: 한글 문단 폭 +2% (같은 글꼴) | 기능명세 DES-06 · 08 |
| 9 | 디자인 쪽 모순(같은 컴포넌트 인스턴스가 서로 다른 크기)은 구현 FAIL과 구분해 "기준 확인 필요"로 보고 | S-1: 칩 41 · 43 | 판정 모델 (REVIEW_REQUIRED 후보) |
| 10 | 잠긴 · 내보내기 금지 원천은 ERROR + 해결 안내, 승인된 스냅샷이 있으면 그것으로 검증 | S-1: REST 403 | 기능명세 DES-14 · design-sources |
