---
status: 결정 반영 (사용자 결정 2026-12-17, 세부는 제안)
updated: 2026-12-17
scope: 3단계 보완 — 여러 디자인 도구의 산출물을 공통 형식(디자인 스냅샷)으로 바꿔 검증하는 구조
---

# 디자인 원천 — 도구별 추출과 공통 형식

> 사용자 지시 (2026-12-17): 디자인은 Figma 말고도 Framer · PSD 등 여러 형태로 전달된다. 웹 디자이너 · 퍼블리셔가 쓰는 도구를 5개 이상 조사하고, 모든 도구와 호환되는 검증 방법을 찾는다. 서로 다른 디자인 파일을 **같은 규격의 데이터로 변환한 뒤** 도구 내부는 그 하나의 형식으로 검증한다. 도구별 추출 방법을 설계한다.
> 사용성 원칙 (사용자 지시, 같은 날): **매번 실행할 때마다 별도 작업이 필요하면 안 된다.** 연결은 처음 한 번, 이후는 자동.

## 요약

| 항목 | 내용 |
|---|---|
| 조사한 도구 | 11개 — Figma · Sketch · Penpot · Adobe XD · Framer · Webflow · Photoshop(PSD) · Illustrator · Zeplin(전달 도구) · 이미지 · PDF 시안(모든 도구 공통) · 디자인 토큰 파일(DTCG) |
| 구조 | **도구별 어댑터 → 디자인 스냅샷(공통 형식) → 기존 검증.** 검증 규칙은 도구를 모른다 |
| 핵심 개념 | ① **공통 형식 = 디자인 스냅샷(DSN)**: 화면 · 요소 트리 · 위치 · 스타일 · 글자 · 이미지 · 토큰 참조 ② **능력 표시(capabilities)**: 원천이 준 정보 종류를 기록하고, 정보가 없는 규칙은 자동으로 NO_REFERENCE ③ **토큰은 W3C DTCG 2025.10 형식으로 통일** |
| 사용성 | API가 있는 도구는 처음 한 번 연결(로그인 · 키), 파일 원천은 계약에 경로 · 링크만. 매 실행 자동으로 가져와 내용 해시로 변경 감지, **바뀌었을 때만** 승인 요청 |
| 남는 수작업 | API도 열린 파일 형식도 없는 도구(Illustrator · Affinity 등)는 사용자가 내보낸 SVG · PDF · PNG를 읽는다 (정보 수준이 낮아짐) |
| 결정 (사용자, 2026-12-17) | 어댑터 + 공통 형식 구조 · MVP 어댑터 = Figma + 이미지 · PDF + DTCG 토큰 + 렌더 기준 · 토큰은 자동 수집(플러그인 내보내기 결정 대체) · 기획 · 명세의 "Figma" 표현 일반화 (§9) |

## 1. 조사한 도구

시장 점유: UX Tools 설문에서 Figma가 UI 디자인 주 도구 82.3%, Framer 0.6% · Penpot 0.3%, Sketch · Adobe XD는 합산으로만 공개. 국내 퍼블리싱 현장에서는 Photoshop(PSD) · XD 시안과 Zeplin 전달도 여전히 쓰인다 (설문 밖 현장 관행 — 별도 확인 필요).

| # | 도구 | 원본 형식 | 기계가 읽는 경로 | 인증 · 조건 | 자동화 | 얻는 정보 수준 (§4) |
|---|---|---|---|---|---|---|
| 1 | **Figma** | `.fig` (비공개 형식) | REST API: 파일 · 노드 · 이미지 렌더 · 버전 | 로그인(OAuth) 또는 개인 토큰(최대 90일). **변수 API는 Enterprise 전용** | ◎ | L3 (Enterprise L4) |
| 2 | **Sketch** | `.sketch` = ZIP + JSON | **공식 JSON Schema**(`@sketch-hq/sketch-file-format`)로 앱 없이 직접 해석. 화면 이미지 렌더는 macOS `sketchtool` 필요 | 파일 접근만 | ◎ (파일) | L4 (색 변수 · 텍스트 스타일 포함), 이미지는 조건부 |
| 3 | **Penpot** (오픈소스) | 자체 형식, 내보내기 파일 | RPC API + **만료 없음 선택 가능한 개인 토큰**, 렌더 내보내기 서비스, 자체 호스팅 가능 | 토큰 1회 | ◎ | L4 (**DTCG 토큰 기본 지원**) |
| 4 | **Adobe XD** | `.xd` = ZIP + JSON (비공개 구조) | 공식 형식 문서 없음. XD 플러그인(UXP) 내보내기 · Zeplin 경유 | — | △ | L2~L3 (경로에 따라) |
| 5 | **Framer** | 클라우드 프로젝트 (디자인이 곧 사이트) | **Server API**(`framer-api`, API 키) 노드 조회 + **게시된 페이지 렌더** | API 키 1회 | ◎ | R (렌더 기준) + L3 |
| 6 | **Webflow** | 클라우드 프로젝트 (디자인이 곧 사이트) | 게시 · 스테이징 URL 렌더 (Data API 활용 범위는 미확인 — §10) | 공개 URL이면 없음 | ◎ | R |
| 7 | **Photoshop** | `.psd` · `.psb` (공개된 바이너리 명세) | 파서(`ag-psd` · `@webtoon/psd`)로 레이어 · 경계 · 문자열 · 일부 효과 · 합성 이미지 | 파일 접근만 | ○ | L2 (텍스트 스타일 · 일부 효과 불완전) |
| 8 | **Illustrator** | `.ai` (PDF 호환) | 직접 해석 어려움 → 내보낸 SVG · PDF | — | △ (내보내기 필요) | L1~L2 |
| 9 | **Zeplin** (전달 도구) | Figma · Sketch · XD에서 내보낸 화면 | REST API: 화면 · 레이어 · 색 · 텍스트 스타일 · 간격 · **디자인 토큰 엔드포인트** | 로그인 · 토큰 1회 | ◎ | L3~L4 (스타일에 연결 안 된 값은 토큰에 없음) |
| 10 | **이미지 · PDF 시안** (Canva · Affinity · Lunacy 등 모든 도구의 공통 출구) | PNG · JPG · PDF | 파일 그대로 | 파일 접근만 | ◎ | L1 |
| 11 | **디자인 토큰 파일** (Tokens Studio · Style Dictionary · Penpot · 각 도구 플러그인) | JSON (**W3C DTCG 2025.10** 안정판) | 파일 · URL | — | ◎ | 토큰만 |

◎ 자동 · ○ 자동(정보 일부) · △ 사람의 내보내기 필요

## 2. 전체 구조

| 원천 | 어댑터 | 공통 형식 | 검증 |
|---|---|---|---|
| Figma · Penpot · Framer · Zeplin API | **API 어댑터** (인증은 1회 — MVP 토큰 파일, 후속 키체인) | **디자인 스냅샷 (DSN)**: 화면 · 요소 트리 · 스타일 · 글자 · 이미지 · 토큰 참조 · 능력 표시 · 출처 · 버전 · 해시 | DES 규칙 (위치 · 크기 · 색 · 글자 · 이미지) |
| `.sketch` · `.psd` · `.xd` · SVG · PNG · PDF | **파일 어댑터** (경로 · 링크만) | ↑ | STY 규칙 (토큰 대조) |
| DTCG 토큰 파일 | **토큰 어댑터** | DSN의 `tokens` | 판정 코어 |
| Framer · Webflow 게시 URL · HTML 시안 | **렌더 어댑터** (도구의 렌더 엔진 재사용) | ↑ | ↑ |

- 어댑터는 **"원본 수집 → 정규화"** 두 단계. 원본은 그대로 보관하고 해시를 남겨, 같은 원본이면 같은 스냅샷이 나온다 (결정성)
- 검증 규칙 · 판정 코어는 DSN만 안다. 새 도구 지원 = 어댑터 하나 추가
- 렌더 어댑터: Framer · Webflow · HTML 프로토타입처럼 **디자인 자체가 웹 페이지**인 경우, 도구의 렌더 엔진(S-3 · S-5에서 확인한 Chromium 실측)으로 기준 페이지를 열어 DOM · 계산된 스타일 · 캡처를 DSN으로 만든다 → 웹과 웹을 같은 엔진으로 비교

## 3. 공통 형식: 디자인 스냅샷 (DSN) 초안

| 부분 | 내용 | 비고 |
|---|---|---|
| `source` | 도구 · 어댑터 버전 · 파일 ID · 원천 버전(리비전) · 가져온 시각 · 원본 해시 | 승인 대상. 원본이 바뀌면 새 스냅샷 |
| `capabilities` | `geometry` · `styles` · `textMetrics` · `tokenRefs` · `tokenNames` · `raster` · `layout`(자동 레이아웃) · `components` 각각 있음/없음/부분 | 규칙 적용 판단 (§5) |
| `frames[]` | 화면 ID · 이름 · 기준 폭 · 높이 · 배경 · 기준 이미지(1x · 2x, 해시) | 계약의 화면 × 화면 크기와 대응 |
| `nodes[]` | ID · 부모 · 종류(묶음 · 글자 · 도형 · 이미지 · 벡터 · 컴포넌트 인스턴스) · 이름 · **경계 상자(프레임 기준 px)** · 회전 · 표시 · 불투명도 · 잘림 | 좌표는 모두 프레임 원점 기준 CSS px |
| 스타일 | 채우기(단색 RGBA · 그라디언트 · 이미지 참조) · 테두리(색 · 두께 · 위치) · 모서리 반경 4개 · 그림자(x · y · 흐림 · 퍼짐 · 색) | 색은 sRGB 8비트로 정규화, 원래 색 공간 기록 |
| 글자 | 내용 · 구간별 글꼴 · 굵기 · 크기 · 행간(px) · 자간(px) · 색 · 정렬 | `%` · `auto` 표기는 px로 환산하고 원래 표기 기록 |
| `tokenRefs` | 속성 → 토큰 경로 (예: `fill[0] → color.primary.600`) | 원천이 주는 경우만 |
| `tokens` | DTCG 2025.10 문서 (토큰 이름 · 종류 · 값 · 별칭 · 모드) | 토큰 어댑터 또는 원천에서 |
| `assets` | 이미지 · 글꼴 (해시) | |

- 기존 2단계 모델의 Reference(Figma 스냅샷)를 이 DSN으로 일반화한다 (§9)
- 스키마는 `@fe-verdict/schema`에 두고 JSON Schema로 공개 (어댑터 · 외부 기여자가 같은 형식을 만들 수 있게)

## 4. 정보 수준 (원천마다 다름)

| 수준 | 가진 것 | 대표 원천 |
|---|---|---|
| L4 | 구조 · 스타일 · 글자 · 기준 이미지 · **토큰 이름까지** | Figma(Enterprise) · Penpot · Sketch(+이미지 조건) · Zeplin |
| L3 | 구조 · 스타일 · 글자 · 기준 이미지 · 토큰 참조(이름 없음) | Figma(Free · Pro · Org) |
| L2 | 레이어 경계 · 문자열 · 일부 스타일 · 기준 이미지 | PSD · SVG 내보내기 · XD |
| L1 | 기준 이미지만 (+ 사람이 지정한 영역) | PNG · JPG · PDF 시안 |
| R | 기준 웹 페이지 (계산된 스타일 · DOM · 캡처) | Framer · Webflow · HTML 시안 |

## 5. 규칙 적용 — 정보가 없으면 자동으로 NO_REFERENCE

| 규칙 묶음 | 필요한 능력 | L4 | L3 | L2 | L1 | R |
|---|---|---|---|---|---|---|
| 요소 위치 · 크기 | `geometry` | ● | ● | ● | ○ 영역 지정 시 | ● |
| 색 · 테두리 · 반경 · 그림자 | `styles` | ● | ● | △ 일부 | — | ● |
| 글자 (글꼴 · 크기 · 행간 · 자간) | `textMetrics` | ● | ● | △ | — | ● |
| 시각 비교 (영역 이미지) | `raster` | ● | ● | ● | ● | ● |
| 토큰 원천 불일치 (F-STY-20) · 의미 토큰 (F-STY-10) | `tokenNames` | ● | △ 값 대조만 | — | — | △ |
| 하드코딩 (코드 토큰 기준) | 디자인 원천 불필요 | ● | ● | ● | ● | ● |

● 판정 · △ 부분 판정 · ○ 조건부 · — NO_REFERENCE (사유: "원천 정보 수준 Lx에 없음")

- 이 표는 기존 상태 모델(NO_REFERENCE · 디자인 범위)을 그대로 쓴다. 정보가 없어서 못 본 것은 PASS로 처리되지 않는다
- 계약에 원천과 기대 수준을 적고, 원천이 기대보다 낮은 정보를 주면 입력 무결성 문제로 보고

## 6. 정규화에서 맞춰야 할 차이

| 차이 | 예 | 처리 |
|---|---|---|
| 단위 · 배율 | PSD 72/144dpi, @2x 시안, pt 단위 | 원천 배율을 계약에 적고 CSS px(1x)로 환산 |
| 색 공간 | Display P3 시안 · PSD 색 프로필 | sRGB로 변환, 원래 공간 기록. 변환 불가면 ERROR |
| 행간 · 자간 표기 | `%` · `auto` · em | 글자 크기 기준 px로 환산 |
| 좌표 원점 | 아트보드 · 페이지 · 회전 | 프레임 원점 기준 축 정렬 상자로 |
| 효과 표현 | Photoshop 효과 ↔ CSS `box-shadow` | 대응 가능한 것만 스타일로, 나머지는 시각 비교로 |
| 글꼴 | 시안 글꼴이 실행 환경에 없음 | 글꼴 이름은 비교, 렌더 차이는 S-5의 글꼴 고정으로 |
| 요소 대응 | 디자인 요소 ↔ 화면 요소 | 기존 원칙대로 **승인된 매핑**만 사용 (원천 무관) |

## 7. 사용성 (사용자 지시 반영)

| 원천 종류 | 처음 한 번 | 매 실행 | 사람이 할 일 |
|---|---|---|---|
| API (Figma · Penpot · Framer · Zeplin) | `fe-verdict connect <도구>` (MVP: 토큰 파일 권한 600 · 후속: 로그인 · 키체인) | 계약의 링크로 자동 수집 · 변경 감지 | 디자인이 **바뀌었을 때만** 승인 1회 |
| 열린 파일 (Sketch · PSD · DTCG · PNG · PDF) | 없음 | 계약의 경로 · 공유 드라이브 · 저장소에서 자동 수집 | 같음 |
| 렌더 기준 (Framer · Webflow 게시 URL · HTML 시안) | 없음 (비공개면 연결 1회) | 자동 렌더 | 같음 |
| 내보내기 필요 (XD · Illustrator · Affinity 원본) | — | 내보낸 SVG · PDF · PNG를 경로로 | 디자인이 바뀔 때 다시 내보내기 (유일한 수작업 — Zeplin 연결이 있으면 그쪽으로 자동화 가능) |

- 인증 정보는 MVP는 저장소 밖 토큰 파일(권한 600), 후속은 운영체제 키체인. 컨테이너에는 넣지 않음 (기존 신뢰 경계). 디자인 수집은 호스트에서, 검증 실행은 컨테이너에서
- 기존 "Figma 변수 = 플러그인 내보내기" 결정은 매 변경마다 수작업이 생겨 이 원칙과 맞지 않음 → **토큰은 DTCG 파일 · 원천 API로 자동 수집**으로 대체 (사용자 결정, 2026-12-17, §9)

## 8. 구현 단위 (테크스펙 §3 반영)

| 패키지 (제안) | 역할 |
|---|---|
| `@fe-verdict/schema` | DSN · DTCG 스키마 |
| `@fe-verdict/design-core` | 어댑터 인터페이스 · 정규화(단위 · 색 · 글자 · 좌표) · 능력 계산 · 해시 · 변경 감지 |
| `@fe-verdict/adapter-figma` · `-penpot` · `-sketch` · `-psd` · `-zeplin` · `-framer` · `-image` · `-dtcg` · `-render` | 원천별 수집 · 변환 |

```ts
interface DesignAdapter {
  id: string;                                   // "figma" | "sketch" | …
  connect?(): Promise<void>;                    // API 원천만, 1회
  fetch(ref: SourceRef): Promise<RawCapture>;   // 원본 수집 (그대로 보관 · 해시)
  normalize(raw: RawCapture): DesignSnapshot;   // 순수 함수
}
```

라이브러리 후보: Sketch 스키마 `@sketch-hq/sketch-file-format`, PSD `ag-psd` 또는 `@webtoon/psd`, Framer `framer-api`, PDF 렌더 `pdfjs-dist`, SVG 해석 · 렌더는 렌더 엔진(Chromium) 재사용 — 모두 제안, 스파이크로 확인.

## 9. 결정

| # | 결정 | 선택지 | 결과 |
|---|---|---|---|
| 1 | 공통 형식 구조 채택 | 어댑터 + DSN / Figma 전용 유지 | **결정: 어댑터 + DSN** (사용자 결정, 2026-12-17) |
| 2 | MVP 어댑터 범위 | 아래 묶음 중 선택 | **결정: Figma + 이미지 · PDF + DTCG 토큰 + 렌더 기준(URL)** (사용자 결정, 2026-12-17). 다음 후보: Penpot · Sketch · PSD · Zeplin |
| 3 | 토큰 수집 | Figma 플러그인 내보내기(기존 결정) / DTCG 파일 · 원천 API 자동 | **결정: DTCG 파일 · 원천 API 자동 수집** — 기존 "플러그인 내보내기" 결정 대체 (사용자 결정, 2026-12-17) |
| 4 | Figma 연결 | 로그인 1회(+CI는 토큰) / 토큰만 | 제안: MVP는 읽기 전용 토큰 파일(권한 600, 1회 설정 · 최대 90일) + 만료 전 안내, 로그인 1회(OAuth)는 PKCE 확인 후 추가. Figma MCP는 월 호출 한도로 제외 ([S-1](spikes/s1-figma.md) §2) (사용자 확인 전) |
| 5 | 기획 · 명세 일반화 | PRD 입력 "Figma 스냅샷" → "디자인 스냅샷", Reference 모델, DES 기능 · F-STY-10 · 20의 "Figma 변수" → "디자인 토큰 원천" | **결정: 일반화** (사용자 결정, 2026-12-17) — 2단계 문서 수정 PR 별도 |

## 10. 확인 못 한 것 (스파이크 후보)

- Sketch 화면 이미지 렌더를 macOS 밖(컨테이너)에서 만들 방법 — 없으면 Sketch 원천의 시각 비교는 macOS 호스트에서만
- PSD 텍스트 스타일(구간별 글꼴 · 크기) 추출 정확도 — 라이브러리가 단락 · 문자 스타일 미지원으로 밝힘
- Figma Free 플랜에서 REST 노드의 변수 참조(`boundVariables`)만으로 토큰 값 대조가 되는지 — MCP로는 이름 · 값을 얻음, REST는 대상 파일 잠김으로 미확인 ([S-1](spikes/s1-figma.md))
- 잠긴 · 내보내기 금지 Figma 파일: REST 전부 403 → 어댑터는 ERROR + 해결 안내, 승인된 스냅샷이 있으면 그것으로 검증 (S-1에서 확인, 동작 설계는 제안)
- Framer Server API가 노드 기하 · 스타일을 어디까지 주는지 (베타 · 요금 상태 포함)
- Penpot의 토큰 API 공개 여부 (문서상 "곧 제공" · "단기 계획")
- XD `.xd` 내부 JSON을 직접 읽을 수 있는지 (공식 문서 없음, 유지보수 모드)
- Webflow Data API로 디자인 정보를 얻을 수 있는지 (현재는 게시 URL 렌더만 전제)
- PSD 대안 파서 `@webtoon/psd`의 지원 범위

## 출처

- UX Tools 설문 (UI 디자인 도구 점유): https://uxtools.co/survey/interface-design/overview
- Sketch 파일 형식 · JSON Schema: https://developer.sketch.com/file-format · https://www.npmjs.com/package/@sketch-hq/sketch-file-format
- Penpot API · 토큰: https://penpot.app/blog/how-to-integrate-penpot-with-your-developer-toolchain-apis-and-webhooks-for-workflow-automation/ · https://help.penpot.app/user-guide/design-tokens/
- Framer Server API: https://www.framer.com/developers/server-api-introduction
- Adobe XD 유지보수 모드: https://helpx.adobe.com/xd/desktop/introduction/faq.html
- Zeplin API · 디자인 토큰: https://zeplin.io/features/design-tokens/ · https://support.zeplin.io/en/articles/5160298-export-design-tokens
- W3C DTCG 2025.10: https://www.w3.org/community/design-tokens/2025/10/28/design-tokens-specification-reaches-first-stable-version/
- PSD 파서: https://github.com/Agamnentzar/ag-psd · https://github.com/webtoon/psd
- Photoshop 파일 형식 명세(Adobe): https://www.adobe.com/devnet-apps/photoshop/fileformatashtml/
- Illustrator PDF 호환 저장(Adobe): https://helpx.adobe.com/illustrator/using/saving-artwork.html
- Webflow 개발자 문서(Data API · 게시 사이트): https://developers.webflow.com/
- Figma MCP 호출 한도: https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/ · https://developers.figma.com/docs/figma-mcp-server/plans-access-and-permissions
- Figma 인증 · 토큰 만료: https://developers.figma.com/docs/rest-api/authentication · Figma 변수 API: https://developers.figma.com/docs/rest-api/variables
