# 디자인 일치도와 웹 사용자 환경 검증

## Figma와 실제 화면을 어떻게 비교할 것인가

### Takeaway
Figma 명세 충족과 이전 구현 대비 시각적 회귀는 별개 검사로 분리한다. 본문의 수치·규칙 제안은 업계 공통 표준이 아니라 제품 설계 초안이다.

### Cited Findings
- Figma REST API는 파일·노드의 JSON과 이미지를 제공하고 특정 version을 조회할 수 있다. — [Figma 파일 API](https://developers.figma.com/docs/rest-api/file-endpoints/)
- 노드에는 위치·크기인 absoluteBoundingBox, 실제 그림자 등을 포함한 absoluteRenderBounds, 채우기·테두리·반경·레이아웃 속성 등이 있다. — [Figma 노드](https://developers.figma.com/docs/rest-api/file-node-types/)
- Playwright는 기준 스크린샷 비교를 지원한다. 브라우저·OS·폰트 등 환경에 따라 이미지가 달라지며 기준 생성과 검사 환경을 같게 유지하도록 안내한다. 픽셀별 색상 차이 threshold와 허용 차이 픽셀 수 maxDiffPixels는 다른 설정이다. — [시각적 비교](https://playwright.dev/docs/test-snapshots)

### Inferences
제품 설계 제안:
- 입력을 고정한다: Figma file/version/node ID, 이미지·폰트 파일 해시, 승인된 요구사항, 대상 URL, viewport, DPR, 브라우저와 OS 이미지, locale/timezone, 테스트 데이터·시계·랜덤 seed, 명시적 화면 준비 조건. 네트워크 idle만으로 폰트·화면 준비 완료를 추정하지 않는다.
- Figma 노드와 DOM locator를 승인된 매핑으로 연결한다. 코드에서 자기 주장하는 data-figma-id만 신뢰하지 말고 고유성·역할·표시 문구·페이지 소속도 함께 검증한다.
- 레이아웃: 노드 좌표를 Figma 프레임 원점 기준으로 정규화하고 브라우저의 실제 bounding box와 비교. CSS px와 실제 이미지 px를 구분한다. 예시 초기 정책은 중요한 요소 x/y/width/height 각각 ±1 CSS px 허용이며 고객별 승인·보정 대상이다. 확대·변형·그림자·스크롤 오프셋을 정규화하지 않고 숫자만 비교하면 오탐 발생.
- 스타일: computed style의 색상·font family/weight/size/line height·radius를 정규화해 비교. 값 비교와 실제 로딩 폰트/줄바꿈/에셋 검증을 병행한다. CSS 값이 동일해도 실제 외관은 다를 수 있다.
- 이미지: 전체 화면·핵심 영역별 reference/actual/diff와 픽셀 수를 저장. 전체 차이율 단일 지표만으로 통과시키지 않는다. 작은 필수 버튼 누락이 전체 면적에서 희석될 수 있으므로 필수 요소 존재·가시성·클릭 가능 여부는 별도 필수 규칙.
- Figma export와 브라우저는 렌더러가 다르다. 직접 이미지 비교는 허용오차를 보정한 디자인 검사로 사용하고, 최초 구현은 디자인 속성 검사와 디자인 담당자 검토를 거쳐 브라우저 기준 이미지를 승인한다. 그 이후 브라우저 대 브라우저 비교가 시각적 회귀 검사다.
- hover/focus/active/disabled/loading/error/empty, 모달 열림·닫힘 등 명세에 있는 상태를 각각 검사한다. 애니메이션 비활성 캡처와 실제 모션 시간·전환 검사는 분리한다.
- 증거: 노드 ID, locator, 예상/실측 속성, 오차, 뷰포트, 상태, 세 이미지, 실행 환경 해시.
- baseline 자동 갱신 금지. mask·hidden CSS·허용오차·비교 영역 변경은 검증 정책 변경으로 기록·승인한다. 동적 영역 마스킹은 좁은 사전 승인 영역만, 마스크 밖/안의 존재·내용 검증을 따로 둔다.

### Gaps
- 범용적인 픽셀 차이 허용률은 없다. 프로젝트·렌더링 환경별로 정상 차이를 실측해 승인해야 한다.
- 제공되지 않은 모바일 화면이나 상태는 디자인 일치도 '기준 없음'이다. AI가 추정한 디자인을 정답으로 삼아 통과시키지 않는다.
- 미적 적절함, 콘텐츠의 의미, 디자인 자체의 품질은 이 비교로 보장하지 않는다.

## 반응형과 웹 표준 및 접근성을 어떻게 판정할 것인가

### Takeaway
고정된 기기 목록만 검사하기보다 요구 화면과 breakpoint 경계 및 콘텐츠 변화를 조합한다. 접근성은 자동 검사와 사전 정의된 조작 검사를 수행하되 자동 결과를 전체 WCAG 적합성으로 표현하지 않는다.

### Cited Findings
- Playwright는 viewport, DPR, 터치, locale, timezone, color scheme 등의 설정을 지원한다. — [에뮬레이션](https://playwright.dev/docs/emulation)
- Playwright와 axe 통합은 현재 화면 상태를 검사하며 숨겨진 메뉴는 먼저 열어야 검사된다. 자동 검사만으로 모든 접근성 문제를 발견할 수 없다고 명시한다. — [접근성 테스트](https://playwright.dev/docs/accessibility-testing)
- W3C 역시 자동 도구는 모든 접근성 항목을 판단할 수 없고 사람 판단이 필요하다고 설명한다. — [접근성 도구의 범위](https://www.w3.org/WAI/test-evaluate/tools/selecting/)
- WCAG 2.2 AA 텍스트 대비는 일반 4.5:1, 큰 텍스트 3:1이며 장식·비활성·로고 등의 예외가 있다. — [대비 기준](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum)
- 포인터 타깃 최소 크기는 24×24 CSS px 또는 명시된 간격·동등 조작·인라인 등 예외 적용이다. 44×44를 AA 필수라고 표현하지 않는다. — [타깃 크기](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum)
- Reflow는 일반 세로 스크롤 콘텐츠에서 320 CSS px 너비 상당의 조건에서 정보·기능 손실 없이 양방향 스크롤이 필요하지 않도록 요구하며 본질적으로 2차원인 콘텐츠 예외가 있다. — [Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)
- Nu HTML Checker는 자체 동작이 변할 수 있으며 단독 인증 수단이 아니라 오류 발견 도구라고 안내한다. 렌더링된 DOM 검사 방법도 제공한다. — [Nu Checker](https://validator.w3.org/nu/about.html)

### Inferences
제품 설계 제안 규칙표:

| 영역 | 검사 로직 | 초기 판정 정책 | 증거 |
|---|---|---|---|
| 반응형 | 명세 viewport + breakpoint 직전/정확/직후 + 중간 너비 실행 | 필수 콘텐츠·조작 누락 0건; 사전 승인 외 전역 가로 넘침 0건 | viewport별 DOM bounds·이미지 |
| 긴 콘텐츠 | 긴 제목·한글/영문·긴 URL·0/1/다수 항목 fixture | 필수 텍스트 손실·버튼 가림 없음; 말줄임은 승인 정책에 따름 | fixture ID·오버플로 요소 |
| 겹침 | box 교차 + 실제 hit testing + visible 상태 | 의도된 overlay 허용, 핵심 조작 방해 실패 | 겹침 요소·좌표·캡처 |
| 확대/접근성 reflow | 200% 글자 확대·정해진 reflow 조건 | 기능·정보 손실 없음, 2D 예외 별도 기록 | 배율·실측 화면 |
| HTML | 고정 버전 Nu/AST 규칙으로 원본 HTML과 상태별 DOM 검사 | 채택한 오류 규칙 0건; 표준 인증이라고 표현 안 함 | 규칙 ID·HTML 위치 |
| 문서 의미 | 제목·landmark·label·버튼/링크 역할 검사 | 명세에 맞는 이름·역할·상태 필수 | DOM/접근성 트리 |
| 자동 접근성 | axe 규칙 버전·WCAG 매핑 고정, 주요 상태마다 실행 | 적용 대상 규칙 위반 0건, incomplete는 검토 필요 | rule ID·node·상태 |
| 키보드 | Tab/Shift+Tab/Enter/Space/Escape 시나리오 | 핵심 흐름 완료, 모달 포커스 진입/복귀, trap 없음 | 포커스 순서·trace |
| 대비/타깃 | 실제 상태별 색상·조작 영역 검사 | WCAG 각 기준과 예외 적용; 판단 불가 배경은 검토 | 실측 비율·크기·예외 |
| 사용자 설정 | reduced motion, dark, forced colors 등 지원 정책별 실행 | 핵심 정보·기능 보존; 승인된 동작 충족 | 설정·상태별 캡처 |

### Gaps
- 모든 DOM 사각형 교차를 결함으로 취급하면 의도된 디자인을 오탐한다. 일반 검사는 후보 발견이고 명시적 요소 관계 검사만 확정 판정하기 쉽다.
- 대체텍스트 적절성·포커스 논리성·스크린 리더 실제 경험은 별도 사람 검토가 남는다. 실행 불가/미검사/검토 필요를 통과와 분리한다.

## 호환성 국제화 검색 노출을 어디까지 자동화할 것인가

### Takeaway
지원 환경과 콘텐츠 정책을 먼저 명세화한 뒤 동일 시나리오를 실행한다. 검사 환경 목록을 결과에 첨부하고 미검사 환경까지 지원한다고 표현하지 않는다.

### Cited Findings
- Playwright는 Chromium·Firefox·WebKit과 Chrome·Edge 채널을 지원한다. Playwright WebKit은 Safari 브랜드 브라우저 자체가 아니며 플랫폼별 기능 차이가 있다. — [브라우저](https://playwright.dev/docs/browsers)

### Inferences
제품 설계 제안:
- 호환성: 승인된 브라우저 버전 행렬에서 핵심 시나리오 전부 성공, 런타임 오류·필수 UI 가림 0건. 에뮬레이션과 실기기 테스트 결과를 분리하고 가상 키보드·IME·기기 회전 등 실제 기기 의존 부분을 명시한다.
- 국제화: locale/timezone과 날짜 fixture 고정; 누락 번역키 0건; 승인 문구와 정확 일치; 날짜·금액은 예상 문자열 fixture; 장문 번역 레이아웃; 지원한다면 RTL·한글 조합 입력 중 제출 방지 시나리오.
- SEO/공유: 공개 페이지 프로필에만 적용; route별 title/description/canonical/robots/공유 메타와 승인 명세 비교; 초기 HTML/렌더링 이후 DOM 구분; 구조화 데이터 schema 검사와 실제 콘텐츠 값 비교. 검색 순위 보장을 의미하지 않음.
- 공통 결과 단위: route × state × viewport × browser × locale. 예상 검사 목록을 사전에 생성하고 누락된 조합은 성공 수에 포함하지 않음. 전체 곱이 과대하면 핵심 조합을 명시적으로 선정하고 누락 범위를 공개.

### Gaps
- 지원 기기·언어·페이지 유형 및 SEO 요구가 아직 정해지지 않아 위 항목은 적용 프로필 초안이다.
