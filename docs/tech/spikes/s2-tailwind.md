---
status: 완료 (2026-12-16)
spike: S-2 — 대상 Tailwind 컴파일러로 클래스 → CSS 해석 → 하드코딩 탐지 · 토큰 제안
target: FigmaMcp @ 23c60a8 (Next.js 16.4 · Tailwind 4.3.3)
code: 브랜치 `spike/s2-s3-s5` `spikes/s2-tailwind/run.mjs` (머지하지 않음)
---

# S-2 대상 Tailwind 해석 · 하드코딩 탐지

## 질문과 답

| 질문 | 결과 |
|---|---|
| 대상이 쓰는 Tailwind를 도구가 찾아 쓸 수 있나 | **됨.** FigmaMcp는 `@tailwindcss/node`를 직접 의존하지 않고 `@tailwindcss/turbopack`을 통해 간접 의존한다. 대상 `node_modules`를 따라 올라가며 `postcss` · `vite` · `turbopack` · `cli` 통합 패키지 경유로 찾으면 해결. 패키지 `exports`가 `package.json` 경로를 막아 `require.resolve` 대신 폴더 탐색이 필요 |
| 클래스 → CSS가 대상과 같은가 | **같음.** 대상의 `compile()` · `__unstable__loadDesignSystem()`에 대상 진입 CSS(`globals.css`)를 넣어 대상의 `@theme` · `tokens.css` import까지 그대로 해석 |
| 하드코딩을 정확히 분류하나 | **됨 — 단, 구문 분석 결과로 판정해야 함.** 문자열에 `[`가 있는지로 보면 `[&_svg]:size-5` 같은 변형(variant)까지 잡혀 오탐. 디자인 시스템의 `parseCandidate()`로 값 종류(`arbitrary` · `named`)와 임의 속성(`[color:…]`)을 구분 |
| 토큰 제안이 되나 | **됨.** fixture: `bg-[#607e5f]` → `--primary-600`, `[color:#4d3121]` → `--brown-900`, `rounded-[12px]` → `--radius-card` · `--radius-lg`. 실제 대상: `rounded-[8px]` (ProductManager.tsx:94) → `--radius-input` · `--radius-md` |
| 소스 위치가 정확한가 | **됨.** Tailwind 스캐너(`@tailwindcss/oxide`)의 후보 위치 → 행 · 열. 표본 32건 모두 일치, 한글이 앞에 있는 줄에서도 문자 단위로 일치 |
| 속도 | 컴파일 65~190ms · 스캔 12~24ms · 분석 130~150ms (파일 161개, 클래스 사용 3,883건) |

## 첫 대상 실측 (FigmaMcp, fixture 제외)

| 분류 | 건수 | 비고 |
|---|---|---|
| 임의값 — 길이 | 125 | 대부분 레이아웃 치수: `max-w-[1440px]` 34 · `w-[…]` 17 · `size-[…]` 14 · `h-[…]` 14 |
| 임의값 — 기타 | 39 | `grid-cols-[96px_1fr]` · `transition-[…]` · `calc(…env(safe-area-inset-bottom))` 등 |
| 임의값 — 변수 참조 | 7 | `origin-(--radix-…)` — 하드코딩 아님(별도 검사) |
| 임의값 — 퍼센트 | 4 | |
| 프로젝트 밖 테마 색 | 2 | `bg-black/50` (dialog · sheet) — Tailwind 기본 팔레트 |
| 임의 속성 | 2 | `[scrollbar-width:none]` |
| 합계 | 179 (54개 파일) | 토큰과 값이 같은 것 1건 |

디자인 값으로 볼 만한 것: `text-[11px]` 6곳(글자 크기 토큰 없음) · `text-[13px]` · `lg:text-[44px]` · `rounded-t-[20px]` 3곳 · `rounded-[16px]` · `mt-[15px]` · `mt-[11px]` · `px-[18px]`(button.tsx).

## 설계에 반영할 것

1. **대상 패키지 찾기 규칙**: 대상 트리에서 직접 → 통합 패키지(`@tailwindcss/postcss` · `vite` · `turbopack` · `cli`) 경유 순. 버전과 찾은 경로를 실행 환경 기록(TRU-26)에 남긴다. 못 찾으면 STY 정적 검사는 ERROR
2. **판정 단위 = 파싱된 후보**: `parseCandidate()` 결과로 분류. 문자열 패턴 판정 금지
3. **속성 범위 정책이 필요 (규칙 카탈로그 반영)**: 임의값 179건 중 대다수가 레이아웃 치수다. "디자인 값"으로 볼 유틸리티 범위(색 · 간격 · 글자 크기 · 행간 · 자간 · 반경 · 그림자 · 테두리 두께)와 레이아웃 치수(`w` · `h` · `max-w` · `grid-cols` …)를 계약에서 나눠야 한다. 기본값 제안: 디자인 값 = FAIL 대상, 레이아웃 치수 = 보고만
4. **기본 팔레트 예외**: `white` · `black` · `transparent` · `current`를 허용할지 계약 설정으로 (`bg-black/50` 같은 오버레이)
5. **`calc()` · `env()` 안의 리터럴**: `calc(32px+env(…))`의 `32px`처럼 식 안의 값은 값 파싱이 필요 — MVP는 식 전체를 "기타"로 보고, 리터럴 추출은 후속
6. **한계 (이 경로로 못 잡는 것)**: 문자열 조합으로 만든 클래스(`` `px-${n}` ``), 인라인 `style={{…}}`, CSS 파일 안의 리터럴 → 소스 구문 트리(TS 파서) · CSS 파서 경로가 별도로 필요. 런타임에서만 정해지는 클래스는 S-3(렌더 캐스케이드)가 보완
7. 도구 의존성: 없음(대상 것을 씀). 도구 쪽에 추가로 필요한 것은 TS 파서(인라인 스타일 · `cn()` 인자) · CSS 파서 — 라이브러리 선택은 테크스펙에서 제안 · 확인

## 재현

```
node spikes/s2-tailwind/run.mjs <대상 루트> src/app/globals.css
EXTRA=<fixture.tsx 절대경로> node spikes/s2-tailwind/run.mjs <대상 루트>   # fixture 포함
```

이 스파이크는 대상 코드를 **호스트에서** 로드했다(측정 목적). 실제 도구에서는 대상 의존성 로드를 컨테이너 안에서 한다 (`../topology.md` §2, PR #23).
