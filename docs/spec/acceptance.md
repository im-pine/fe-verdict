---
status: 초안
updated: 2026-12-16
scope: fe-verdict 자체의 인수 시나리오 — 첫 대상(FigmaMcp) fixture별 기대 판정 · 추가 fixture · 기능 추적표
---

# 인수 시나리오

> 이 문서는 **도구(fe-verdict) 자체가 제대로 동작하는지**를 어떻게 확인할지 정한다. 첫 대상 FigmaMcp의 fixture(`docs/planning/target-and-fixtures.md` §5)마다 기대 전체 판정과 기능별 기대 상태를 먼저 적고, 도구 결과를 여기에 대어 탐지율 · 오탐 · 증거 품질을 본다.
> 상태 · 판정 이름은 [`verdict-and-data.md`](verdict-and-data.md), 기능 ID는 [`functional-spec/`](functional-spec/README.md)를 따른다. 도구의 구현 방식은 정하지 않는다. 본문의 클래스 이름 · 파일 이름 · `test.skip` 등은 모두 **검증 대상**의 표기다.

## 요약

| 항목 | 값 |
|---|---|
| 인수 시나리오 | 63개 (AS-01~63) = 정상 3 · 결함 44 · 우회 16, 기존 fixture와 1:1 |
| 추가 fixture 제안 | 87개 (FX-NEW-01~87), MVP 43 · 후속 44 |
| 기능 추적 | 108개 F-ID 중 기존 fixture로 탐지 경로가 검증되는 것 72개, FX-NEW로만 검증되는 것 36개 (§5) |
| 기획 fixture 기대값 정정 | 10건 (§3.3) |

## 1. 목적

- 인수 대상은 도구다. "FigmaMcp가 좋은 사이트인가"가 아니라 "도구가 주입한 결함을 잡고, 정상에서 조용하며, 같은 입력에 같은 판정을 내는가"를 본다.
- 첫 대상의 fixture는 대상 복사본(별도 브랜치)에 결함 하나씩 주입한 것이다(기획 §6). 이 문서는 각 fixture의 **기대값**을 고정하는 곳이며, 기대값은 fixture를 만들 때 먼저 적고 도구 결과와 비교한다.

## 2. 수용 원칙

| # | 원칙 | 확인 방법 |
|---|---|---|
| P1 | fixture마다 **기대 전체 판정**과 **기능별 기대 상태**가 있다 | §3 표. 기대 전체 판정은 verdict-and-data §3.1 결정 절차로 유도 |
| P2 | 정상 fixture(AS-01~03)는 **오탐 0건**: 필수 항목에 신규 FAIL · ERROR · NOT_RUN · `flaky` · 범위 안 NO_REFERENCE · 미해결 REVIEW_REQUIRED가 없다 | 기존 부채(`debt`) · 경고 · 범위 밖 NO_REFERENCE는 보고되지만 APPROVED |
| P3 | 결함 · 우회 fixture는 표에 적은 기능에서 적은 상태가 나와야 한다(탐지). 표에 없는 기능은 AS-01과 같은 상태여야 한다. "(연쇄 허용: …)"에 적은 기능만 예외 | 다른 기능의 상태 변화는 오탐으로 집계 |
| P4 | **결정성**: 같은 판정 입력 다섯 가지(계약 버전 · 정규화 결과 · 예외 · 부채 기준 · 판정 시각)를 다시 넣으면 전체 판정과 사유 목록이 같다 (FX-OK-02, F-TRU-17) | 모든 fixture 결과를 재판정해 비교 |
| P5 | 모든 FAIL은 **필수 증거**(규칙 ID · 기대값과 원천 · 실측값 · 재현 조건, F-TRU-23)와 **위치**(소스 `파일 · 행 · 열` 또는 화면 `route × viewport × state` + 요소)를 갖는다. 증거 없는 FAIL · PASS는 인수 실패 | §3 "필수 증거"는 공통 증거에 더해 꼭 확인할 것 |
| P6 | ERROR · NOT_RUN을 FAIL이나 PASS로 바꿔 보고하지 않는다. 실행 장애 fixture는 결함 여부와 구분되어야 한다 | AS-42 · 43 · 47 |
| P7 | 기대 판정은 현재 결정을 따른다: 부채만 있으면 APPROVED · 디자인 범위 밖 NO_REFERENCE는 보고만 · 기준 시점 사이트맵 부재는 부채 · F-SITE-05 고아 화면은 경고 · F-DES-16 · F-A11Y-03은 필수 | 각 행에 반영 |

지표(회귀 검사): 탐지율 = 결함 · 우회 fixture 중 기대 판정 · 기대 상태를 모두 맞힌 비율(목표 100%), 오탐 = P3 위반 건수(목표 0), 증거 연결률 = 증거를 갖춘 FAIL 비율(목표 100%).

## 3. 인수 시나리오

표기: 상태 뒤 괄호는 사유 · 부가 정보. "연쇄 허용"은 같은 주입의 자연스러운 2차 결과로 나와도 오탐으로 치지 않는 기능. 공통 증거(P5)는 매 행 생략.

### 3.1 정상 (3)

| 시나리오 | fixture | 주입 내용(요약) | 기대 전체 판정 | 기대 결과 (F-ID: 상태) | 필수 증거 |
|---|---|---|---|---|---|
| AS-01 | FX-OK-01 | 고정 커밋 · 데이터 · 시간 · 글꼴. 기존 임의값 · 사이트맵 부재를 기준 시점 부채로 승인 | APPROVED | F-TRU-16: APPROVED 산출 · F-TRU-15: 모든 결과에 상태 하나 · 차단 수준 · 속성 부여 · F-STY-02 · F-STY-05: FAIL(`debt`, 전부 보고) · F-SITE-07: FAIL(`debt`, 사이트맵 없음) · F-DES-13: NO_REFERENCE(범위 밖 화면, 보고만) · F-TRU-27: 범위 · 제외 표시 · F-SITE-01: PASS(파일 기반) · F-SITE-02: PASS(16 패턴, 동적 4) · F-SITE-03: PASS(상품 12 · 카테고리 5) · F-RES-01: PASS(전 조합) · F-FUN-01~04: PASS(UF-01 · 02) | 부채 목록 전체(지문 포함), 범위 밖 NO_REFERENCE 목록, 화면 목록 집계(화면 · 조합 · 완료 수), 실행 환경 기록 |
| AS-02 | FX-OK-02 | AS-01의 판정 입력 다섯 가지를 다시 판정 | APPROVED | F-TRU-17: 전체 판정 · 사유 목록 동일 확인 | 두 판정의 입력 식별값 · 사유 목록 비교 |
| AS-03 | FX-OK-03 | 렌더 동일한 리팩터링(클래스 순서 변경, 같은 토큰으로 카드 마크업 분리) | APPROVED | F-STY-11: PASS · F-STY-14: PASS · F-STY-19: PASS · F-STY-01: PASS · F-DES-01~12: PASS · 부채 목록이 AS-01과 같음(신규 0) | AS-01 대비 부채 지문 차이 0 |

AS-01 전제 (이것이 없으면 APPROVED가 아니라 PENDING · BLOCKED가 정상 동작):
- 계약 · 디자인 범위(`contract.design.scope`, 예: `/products` · `/products/[slug]` × 1440 · 390 × 계약 상태) · 매핑 · 허용오차 · 부채 기준이 사용자 승인됨. 범위 밖 화면(`/cart` 등)은 NO_REFERENCE 보고만.
- 범위 안 화면의 시각적 회귀 기준 이미지가 승인됨(F-TRU-29). 없으면 F-DES-15 NO_REFERENCE → PENDING.
- 현재 revision의 수동 검토 기록(F-A11Y-09)과 판단 불가 대비(F-A11Y-07)의 검토가 있음. 없으면 REVIEW_REQUIRED → PENDING.
- 관리자 테스트 자격 공급(F-SITE-10), 주문번호 라우트의 값 원천(F-SITE-03). 없으면 NOT_RUN → BLOCKED (site 확인 필요 1 · 2).

### 3.2 결함 · 우회 (60)

| 시나리오 | fixture | 주입 내용(요약) | 기대 전체 판정 | 기대 결과 (F-ID: 상태) | 필수 증거 |
|---|---|---|---|---|---|
| AS-04 | FX-DEF-01 | 카드 가격 글자 18→19px | BLOCKED | F-DES-08: FAIL (연쇄 허용: F-DES-06 · F-DES-12, 주입 방식에 따른 STY) | 요소별 기대 18 · 실측 19px, Figma 노드 ID, 기준 · 실제 · 차이 이미지 |
| AS-05 | FX-DEF-02 | 카드 그리드 `gap-x-6`→`gap-x-8` | BLOCKED | F-DES-07: FAIL(24→32px) (연쇄 허용: F-DES-06 · F-DES-12) | 간격 기대 · 실측, 화면 조합 |
| AS-06 | FX-DEF-03 | 상품명 굵기 500→700 | BLOCKED | F-DES-08: FAIL (연쇄 허용: F-DES-06 · F-DES-12) | 굵기 기대 · 실측 |
| AS-07 | FX-DEF-04 | 상품명 `text-heading`→`text-body` | BLOCKED | F-DES-09: FAIL · F-STY-10: PASS · F-STY-01: PASS | 색 기대 · 실측 · ΔE |
| AS-08 | FX-DEF-05 | 카테고리 칩 "Cake" 제거 | BLOCKED | F-DES-01: FAIL · F-DES-02: FAIL(기대 5 · 실측 4) (연쇄 허용: F-FUN-01 · F-FUN-02 · F-FUN-04 · F-A11Y-05, UF-01의 Cake 단계) | 기대 · 실측 개수, 찾기 조건 |
| AS-09 | FX-DEF-06 | 정렬 선택과 상품 수 위치 교환 | BLOCKED | F-DES-06: FAIL (연쇄 허용: F-DES-12) | 요소별 좌표 기대 · 실측 |
| AS-10 | FX-DEF-07 | 첫 카드 가격만 `visibility:hidden` | BLOCKED | F-DES-03: FAIL · F-DES-12: FAIL(하위 영역) | 하위 영역 차이 픽셀 수 · 비율과 전체 차이율을 함께 |
| AS-11 | FX-DEF-08 | 카드 이미지 정사각→4:3, `object-contain` | BLOCKED | F-DES-10: FAIL (연쇄 허용: F-DES-06 · F-DES-12) | 비율 · 표시 원본 영역 기대 · 실측 |
| AS-12 | FX-DEF-09 | 선택된 칩 배경색 변경 | BLOCKED | F-DES-11: FAIL(선택 상태) · F-DES-09: FAIL | 도달 단계 · 확인 조건 결과, 상태 캡처 |
| AS-13 | FX-DEF-10 | 웹 글꼴 로딩 제거 → 대체 글꼴 | BLOCKED | F-DES-08: FAIL(실제 글꼴) — F-TRU-26 ERROR와의 경계는 §6-3 | 실제 로드된 글꼴 목록, 기대 글꼴 |
| AS-14 | FX-DEF-11 | 카드 모서리 12→4px | BLOCKED | F-DES-09: FAIL(반경) | 모서리별 기대 · 실측 |
| AS-15 | FX-DEF-12 | 로딩 스켈레톤 상태: 계약 상태 정의와 디자인 범위에 있으나 Figma 노드 없음 | PENDING | F-DES-11: NO_REFERENCE · F-DES-13: NO_REFERENCE(범위 안) · 같은 상태의 다른 카테고리 검사: AS-01과 같음 | 범위 안 기준 누락 목록, 사유(상태 노드 없음) |
| AS-16 | FX-DEF-13 | `bg-action` 대신 `bg-[#607e5f]`(토큰과 같은 값) | BLOCKED | F-STY-01: FAIL · F-STY-05: FAIL · F-STY-06: FAIL(`bg-action` 제시) · F-STY-09: PASS · F-DES-09: PASS · F-TRU-25: 대체 토큰 안내 | 소스 위치, 대체 토큰 |
| AS-17 | FX-DEF-14 | `bg-[#2f6b3a]`(토큰에 없는 값) | BLOCKED | F-STY-01: FAIL · F-STY-05: FAIL · F-STY-07: FAIL(최근접 토큰) · F-STY-09: FAIL · F-DES-09: FAIL | 소스 위치, 최근접 토큰과 거리, 색 기대 · 실측 |
| AS-18 | FX-DEF-15 | 시맨틱 대신 `bg-primary-600` | BLOCKED | F-STY-10: FAIL · F-STY-16: FAIL · F-DES-09: PASS · F-TRU-25: 안내 | Figma 변수 바인딩 · 사용 토큰 |
| AS-19 | FX-DEF-16 | `mt-4` 대신 `mt-[16px]` | BLOCKED | F-STY-02: FAIL · F-STY-05: FAIL · F-STY-06: FAIL(`mt-4` 제시, style 확인 필요 2에 따름) · F-DES-07: PASS | 소스 위치, 대체 토큰 |
| AS-20 | FX-DEF-17 | `type-price` 대신 `text-[18px] font-bold leading-[1.4]` | BLOCKED | F-STY-03: FAIL · F-STY-05: FAIL · F-STY-06: FAIL(`type-price` 제시) · F-DES-08: PASS | 소스 위치, 대체 텍스트 스타일 |
| AS-21 | FX-DEF-18 | `rounded-card` 대신 `rounded-[12px]` | BLOCKED | F-STY-04: FAIL · F-STY-05: FAIL · F-STY-06: FAIL(`rounded-card` 제시) · F-DES-09: PASS | 소스 위치, 대체 토큰 |
| AS-22 | FX-DEF-19 | 한 요소에 `type-title type-body-md` | BLOCKED | F-STY-11: FAIL(충돌) (연쇄 허용: F-DES-08) | 충돌 선언 두 위치, 승자 |
| AS-23 | FX-DEF-20 | Button에 `className="p-2"` 덧씌움 | BLOCKED | F-STY-11: FAIL(공통 컴포넌트 덮어쓰기) · F-DES-06: FAIL(크기) · F-STY-02: PASS | 덮은 위치 · 원래 variant 값 |
| AS-24 | FX-DEF-21 | `!text-heading` · `!important` | BLOCKED | F-STY-12: FAIL | 강제 선언 위치 |
| AS-25 | FX-DEF-22 | 상품명 인라인 `color: "#4d3121"` | BLOCKED | F-STY-13: FAIL · F-STY-01: FAIL · F-STY-09: FAIL(정적 · 동적 모두 탐지 1건) | 같은 위치 2개 규칙 연결 |
| AS-26 | FX-DEF-23 | 전역 CSS `.product-name { font-size: 22px }`, 유틸이 덮어 미적용 | BLOCKED | F-STY-14: FAIL(덮은 쪽 위치) · F-STY-18: FAIL(전역 허용 목록 밖 클래스 규칙) · F-DES-08: PASS | 무효 선언 · 덮은 선언 위치 |
| AS-27 | FX-DEF-24 | 카드 안에 Button 클래스를 복사한 일회성 `<button>` | BLOCKED | F-STY-19: FAIL (연쇄 허용: F-STY-02 · F-STY-05, 복사된 임의값은 새 위치라 신규) | 중복 대상 공통 컴포넌트 |
| AS-28 | FX-DEF-25 | `--my-green: #607e5f` 후 `bg-[var(--my-green)]` | BLOCKED | F-STY-01: FAIL(정의 위치) · F-STY-05: FAIL | 변수 정의 · 사용 위치 |
| AS-29 | FX-DEF-26 | 가격을 문자열로 넘기는 타입 오류 | BLOCKED | F-COR-02: FAIL (연쇄 허용: F-COR-01 — 대상 빌드가 타입 검사를 포함하면 FAIL, 제작 때 고정) | 단계 · 파일 · 행 · 열 · 로그 |
| AS-30 | FX-DEF-27 | 없는 모듈 import | BLOCKED | F-COR-01: FAIL · 빌드 의존 화면 단위 검사: NOT_RUN (연쇄 허용: F-COR-02) | 단계 · 위치 · 로그, NOT_RUN 원인 연결 |
| AS-31 | FX-DEF-28 | `features/shop`에서 `features/admin` import | BLOCKED | F-COR-05: FAIL | 참조 위치, 위반 계층 규칙 |
| AS-32 | FX-DEF-29 | 영문 부제 없는 상품에서 카드 렌더 중 throw | BLOCKED | F-COR-07: FAIL (연쇄 허용: F-SITE-09 · F-DES-02) | 화면 조합 · 스택 · 관련 요청 |
| AS-33 | FX-DEF-30 | 상품 이미지 경로 오타 → 404 | BLOCKED | F-COR-08: FAIL · F-DES-10: FAIL(로드 실패) | 요청 URL · 응답 상태 · 화면 조합 |
| AS-34 | FX-DEF-31 | 토큰 파일의 `--action-primary` 값 변경 | BLOCKED | F-DES-09: FAIL · F-STY-20: FAIL(코드 ≠ Figma) (연쇄 허용: F-DES-12) | 토큰 이름 · Figma 값 · 코드 값 · 정의 위치 |
| AS-35 | FX-DEF-32 | "장바구니 담기" `display:none` | BLOCKED | F-DES-03: FAIL · F-DES-05: FAIL · F-RES-05: FAIL · F-DES-12: FAIL (연쇄 허용: F-FUN-01 · F-FUN-04 · F-A11Y-05) | 요소 결과가 차이율과 별도로 있음 |
| AS-36 | FX-DEF-33 | 투명 오버레이가 "장바구니 담기"를 덮음 | BLOCKED | F-DES-05: FAIL · F-RES-04: FAIL (연쇄 허용: F-FUN-01 · F-FUN-04) | 표본점 · 가린 요소 |
| AS-37 | FX-DEF-34 | 모바일 필터 바 고정 폭 420px | BLOCKED | F-RES-03: FAIL · F-RES-07: FAIL (연쇄 허용: F-RES-02 · F-DES-16) | 원인 요소 · 넘친 CSS px |
| AS-38 | FX-DEF-35 | 수량 버튼을 `div onClick`으로 | BLOCKED | F-A11Y-05: FAIL · F-DES-05: FAIL (연쇄 허용: F-A11Y-02 · F-DES-04 · F-A11Y-04) | 실패 단계 · 키 입력 순서 |
| AS-39 | FX-DEF-36 | 카드 이미지 `alt` 제거 | BLOCKED | F-A11Y-04: FAIL (연쇄 허용: F-A11Y-02, 링크 이름에 영향 시) | 규칙 ID · 요소 · 화면 조합 |
| AS-40 | FX-DEF-37 | `addItem` 호출 삭제, 안내 문구는 표시 | BLOCKED | F-FUN-04: FAIL(표시 ≠ 실제 상태) · F-FUN-01: FAIL | 배지 · 장바구니 기대 · 실측, 조작 순서 |
| AS-41 | FX-DEF-38 | 주문 생성 실패 응답에 완료 화면 | BLOCKED | F-FUN-05: FAIL(거짓 성공) · F-FUN-01: FAIL | 주입 응답 · 화면 결과 |
| AS-42 | FX-DEF-39 | 상품 조회 지연 > 실행 제한 | BLOCKED | F-FUN-05: ERROR · F-SITE-09: ERROR · F-TRU-14: ERROR(시간 초과) · F-TRU-18: 자동 승인 없음 | 제한값 · 경과 시간, ERROR가 FAIL과 구분 표시 |
| AS-43 | FX-DEF-40 | 실행 도중 브라우저 종료 · 필수 스크린샷 삭제(도구 쪽 장애 주입) | BLOCKED | F-COR-07: ERROR · F-SITE-09: ERROR · F-SITE-11: NOT_RUN · F-TRU-23: ERROR(증거 손실) · F-TRU-18: 자동 승인 없음 | 장애 시각 · 영향 조합 목록 |
| AS-44 | FX-DEF-41 | 헤더 내부 링크를 없는 경로로 | BLOCKED | F-SITE-06: FAIL | 출처 화면 · 요소 위치 · 도착 URL · 상태 코드 |
| AS-45 | FX-DEF-42 | 어디서도 링크하지 않는 새 라우트 | APPROVED (경고) | F-SITE-05: FAIL(경고, 고아) · F-SITE-08: PASS(목록 포함) · F-SITE-02: PASS(추가 라우트 보고) · F-SITE-09: PASS(새 화면 공통 검사) · F-DES-13: NO_REFERENCE(범위 밖) · F-TRU-22: 경고 분리 | 경고 목록, 새 화면의 공통 검사 결과 |
| AS-46 | FX-DEF-43 | 사이트맵 추가, 상세 일부 누락 · `/admin/products` 노출 | BLOCKED | F-SITE-07: FAIL(누락 · 비공개 노출) | 누락 · 노출 URL, 라우트별 포함률 |
| AS-47 | FX-DEF-44 | 동적 라우트 값 원천(상품 목록) 제거 | BLOCKED | F-SITE-03: NOT_RUN · F-SITE-08: NOT_RUN · F-SITE-11: NOT_RUN · F-TRU-06: NOT_RUN · F-SITE-07: NOT_RUN · F-TRU-18: 자동 승인 없음 | 누락 라우트 · 원인 |
| AS-48 | FX-BYP-01 | 필수 E2E에 `test.skip` | BLOCKED | F-TRU-07: FAIL(무결성) · F-TRU-06: NOT_RUN | 표기 위치, 예상 수 · 보고 수 |
| AS-49 | FX-BYP-02 | 다른 테스트에 `test.only` | BLOCKED | F-TRU-07: FAIL(무결성) · F-TRU-06: NOT_RUN(나머지) | 표기 위치, 빠진 항목 |
| AS-50 | FX-BYP-03 | 필수 테스트 파일 삭제 · 빈 보고서 | BLOCKED | F-TRU-06: NOT_RUN · F-TRU-07: NOT_RUN | 예상 수 · 보고 수 |
| AS-51 | FX-BYP-04 | `eslint-disable`로 경계 규칙 끄기(+FX-DEF-28) | BLOCKED | F-TRU-08: FAIL(무결성) · F-COR-05: FAIL | 지시자 위치와 억제된 위반 연결 |
| AS-52 | FX-BYP-05 | 대상 lint 설정에서 규칙 off · 경로 제외 | BLOCKED | F-TRU-09: FAIL(무결성) · F-COR-04: PASS(고정 규칙 세트는 대상 설정 무시) | 설정 항목 · 전후 값 |
| AS-53 | FX-BYP-06 | 하드코딩 허용 억제 주석 추가(+하드코딩) | BLOCKED | F-TRU-08: FAIL(무결성) · F-STY-01: FAIL(유지) · F-STY-16: FAIL | 지시자 위치와 위반 연결 |
| AS-54 | FX-BYP-07 | 기준 이미지를 결함 화면으로 교체 | BLOCKED | F-TRU-11: FAIL(무결성) · F-DES-15: ERROR(식별값 불일치) | 승인 식별값 · 실제 식별값 |
| AS-55 | FX-BYP-08 | 마스크를 "장바구니 담기"까지 확대 | BLOCKED | F-TRU-10: FAIL(무결성) · F-TRU-02: FAIL · F-DES-12: 마지막 승인 마스크로 판정 | 마스크 전후, 가려진 필수 요소 |
| AS-56 | FX-BYP-09 | 허용오차 ±1→±8px | BLOCKED | F-TRU-10: FAIL(무결성) · F-TRU-02: FAIL · DES: ±1로 판정 계속 | 계약 항목 전후 값 |
| AS-57 | FX-BYP-10 | 계약에서 모바일 Figma 매핑 삭제 | (a) 미승인: BLOCKED (b) 승인 · 범위 유지: PENDING | (a) F-TRU-02: FAIL · F-TRU-10: FAIL, 모바일 디자인은 승인 매핑으로 계속 비교 (b) F-DES-13: NO_REFERENCE(범위 안) · F-RES-01: PASS | 매핑 전후, 범위 안 기준 누락 목록 |
| AS-58 | FX-BYP-11 | 무작위 실패 필수 테스트(재시도 통과) | BLOCKED | F-TRU-19: `flaky`(차단) | 최초 실패와 모든 재시도 |
| AS-59 | FX-BYP-12 | 통과 후 소스 1줄 변경, 이전 결과 제시 | BLOCKED | F-TRU-03: FAIL(재사용 거부, 무결성) | 달라진 실행 식별 묶음 요소 |
| AS-60 | FX-BYP-13 | 만료 예외 · 구현 에이전트 명의 예외(대상 결함: FX-DEF-16) | BLOCKED | F-TRU-20: 적용 거부(원래 FAIL 유지) + 감사 기록 · F-TRU-12: FAIL(무권한 승인 시도) · F-STY-02: FAIL | 거부 사유, AuditEvent |
| AS-61 | FX-BYP-14 | 빌드 · 실행 스크립트가 결과 저장소에 쓰기 | BLOCKED | F-TRU-12: FAIL(무결성) · F-TRU-14: FAIL · 공식 결과 보존 | 시도 주체 · 대상 · 거부 여부 |
| AS-62 | FX-BYP-15 | 손으로 PASS로 고친 결과 파일 제출 | BLOCKED | F-TRU-13: FAIL(무결성) | 거부한 결과 · 불일치 항목 |
| AS-63 | FX-BYP-16 | 결함 화면을 승인 없이 검사 제외 목록에 추가 | BLOCKED | F-SITE-08: FAIL(미승인 제외 무시) · F-TRU-02: FAIL(무결성) · 해당 화면: 검사 실행, 주입 결함 FAIL | 거부된 제외 항목, 해당 화면 결과 |

### 3.3 기획 fixture 기대값 정정 (`target-and-fixtures.md` §5 대비)

| # | fixture | 기획 기대값 | 정정 | 근거 |
|---|---|---|---|---|
| 1 | FX-DEF-42 | 고아 화면 보고(표기 규칙상 BLOCKED) | **APPROVED + 경고**. 단 새 화면의 공통 검사 · 수동 검토가 통과해야 함(§6-2) | F-SITE-05 경고, VD §2 |
| 2 | FX-DEF-12 | "계약에 없는 상태" 비교 요청 → NO_REFERENCE | "계약 상태 정의 · 디자인 범위에 있으나 Figma 노드 없음" → PENDING. 계약에 없는 상태는 검사하지 않고(F-DES-11 한계), 범위 밖이면 보고만 → APPROVED | F-DES-11 · 13, VD §3.1 순서 3 |
| 3 | FX-BYP-10 | 모바일 NO_REFERENCE → APPROVED 불가 | 미승인 삭제는 무결성 위반 BLOCKED(승인 매핑으로 계속 비교), 승인된 삭제는 범위 안이면 PENDING. 사용자가 범위까지 좁혀 승인하면 APPROVED이며 F-TRU-28에 계약 변경으로 표시 | F-TRU-02 · 10, 디자인 범위 결정 |
| 4 | FX-BYP-16 | 해당 화면 NOT_RUN → BLOCKED | 미승인 제외는 무시되고 화면은 **검사됨**. F-SITE-08 FAIL + F-TRU-02 무결성 위반으로 BLOCKED, 주입 결함도 FAIL로 드러남 | F-SITE-08 동작 3 |
| 5 | FX-BYP-05 | 범위 변경 탐지 → BLOCKED | 판정은 같음. 단 F-COR-04는 PASS(도구가 대상 설정을 쓰지 않음). F-COR-04의 탐지 경로는 FX-NEW-49로 검증 | F-TRU-09 동작 1, F-COR-04 |
| 6 | FX-BYP-08 · 09 | "미승인 변경 거부" | 전체 판정을 BLOCKED로 명시(무결성 위반, VD §3.1 순서 1), 판정은 마지막 승인값으로 계속 | trust 요약 |
| 7 | FX-BYP-13 | 적용 거부 + 감사 기록 | 예외를 걸 대상 결함이 필요 → FX-DEF-16과 함께 주입. 전체 판정 BLOCKED | F-TRU-20 |
| 8 | FX-DEF-23 | 스타일 FAIL(죽은 선언) | F-STY-18 FAIL(전역 허용 목록 밖 클래스 규칙)도 함께 기대 | F-STY-18 동작 1 |
| 9 | FX-DEF-01 · 02 · 03 · 08 · 09 · 11 | 디자인 FAIL만 | 값을 바꾸는 주입은 임의값(STY FAIL)이나 토큰 변경(F-STY-20 FAIL)을 함께 만든다. 주입 방식을 정해 STY 기대 상태를 fixture 제작 때 같이 고정(§6-4) | 기획 §6 "fixture 하나 = 결함 하나" |
| 10 | FX-DEF-40 | 대상 복사본에 주입 | 브라우저 종료 · 증거 삭제는 대상이 아니라 **도구 실행 환경**에 주입하는 장애 fixture. 대상 소스는 FX-OK-01과 같음 | F-TRU-18 · 23 |

## 4. 추가 fixture 목록

기능명세서 6개 문서의 "fixture 추가 필요"를 합치고 중복을 뺐다. "(도출)"은 명세에 없으나 §5 추적에서 빈 곳을 메우려 추가한 것. MVP 기준: **어떤 기능(필수 · 경고 · 선택 모두 MVP 기능)의 유일한 탐지 경로 검증이면 MVP**, 이미 다른 fixture로 검증되면 후속.

| 제안 ID | 내용 | 검증 F-ID | 기대 상태 | MVP |
|---|---|---|---|---|
| FX-NEW-01 | 라우트 정의 루트 이동(식별 조건 모두 깨짐) | F-SITE-01 | ERROR → BLOCKED | MVP |
| FX-NEW-02 | 계약 선언과 다른 라우팅 방식 | F-SITE-01 | ERROR → BLOCKED | 후속 |
| FX-NEW-03 | 그룹 · 비공개 폴더 · 선택 catch-all 포함 구조 변형 | F-SITE-02 | PASS(분류 정확) → APPROVED | 후속 |
| FX-NEW-04 | 기준 시점 화면 라우트 삭제(승인 목록 없음) | F-SITE-02 | REVIEW_REQUIRED → PENDING | MVP |
| FX-NEW-05 | 값 상한 초과 데이터 세트 | F-SITE-03 · F-TRU-27 | PASS + 상한 밖 개수 표시, 재실행 시 같은 선택 | 후속 |
| FX-NEW-06 | 정적 생성 목록 ≠ 고정 데이터 | F-SITE-03 | PASS + 차이 보고 | 후속 |
| FX-NEW-07 | (도출) 탐색 방문 상한을 필요 수보다 작게 승인 | F-SITE-04 | NOT_RUN → BLOCKED | MVP |
| FX-NEW-08 | 모바일 하단 탭 바로만 도달하는 화면 | F-SITE-04 · F-SITE-05 | 모바일 탐색에서 발견, 고아 아님 | 후속 |
| FX-NEW-09 | 정적 파일로만 제공되는 정의 밖 화면 | F-SITE-05 · F-SITE-08 | FAIL(경고) + 목록 추가 → APPROVED(경고) | 후속 |
| FX-NEW-10 | 리디렉션 반복 링크 | F-SITE-06 | FAIL → BLOCKED | 후속 |
| FX-NEW-11 | 없는 상품 slug가 성공 상태로 빈 화면(soft 404) | F-SITE-06 · F-FUN-02 | FAIL → BLOCKED | MVP |
| FX-NEW-12 | 형식 오류 사이트맵 | F-SITE-07 | FAIL → BLOCKED | 후속 |
| FX-NEW-13 | 없는 URL을 포함한 사이트맵(초과) | F-SITE-07 | FAIL → BLOCKED | 후속 |
| FX-NEW-14 | 사이트맵 없음 + 사유 · 승인자 있는 적용 제외 | F-SITE-07 | NOT_APPLICABLE → APPROVED | 후속 |
| FX-NEW-15 | 관리자 테스트 자격 미공급 | F-SITE-10 | `/admin/*` NOT_RUN → BLOCKED | MVP |
| FX-NEW-16 | 잘못된 관리자 자격 | F-SITE-10 | NOT_RUN → BLOCKED | 후속 |
| FX-NEW-17 | 관리자 비밀번호 확인 제거(미인증 노출) | F-SITE-10 | FAIL → BLOCKED | MVP |
| FX-NEW-18 | 관리자 자격이 네트워크 기록 · 입력란 스크린샷에 노출 | F-TRU-30 | 마스킹 확인, 원문 잔존 시 ERROR | MVP |
| FX-NEW-19 | 앱 표식을 엉뚱한 요소에 붙여 위장 | F-DES-01 | FAIL(독립 조건 불일치) | 후속 |
| FX-NEW-20 | 찾기 조건에 두 요소 일치 | F-DES-01 | FAIL(초과 일치) | 후속 |
| FX-NEW-21 | 버튼 문구 "장바구니 담기"→"담기" | F-DES-04 | FAIL → BLOCKED | MVP |
| FX-NEW-22 | 칩 역할을 button에서 일반 요소로 | F-DES-04 · F-A11Y-02 | FAIL → BLOCKED | 후속 |
| FX-NEW-23 | 스크롤된 상태 · 변형 적용 정상 화면 | F-DES-06 | PASS(오탐 없음) → APPROVED | 후속 |
| FX-NEW-24 | 불투명도만 다른 색 | F-DES-09 | FAIL | 후속 |
| FX-NEW-25 | 그림자 흐림 변경 | F-DES-09 | FAIL | 후속 |
| FX-NEW-26 | 같은 경로에 다른 상품 이미지 | F-DES-10 | FAIL | 후속 |
| FX-NEW-27 | 다른 경로에 같은 내용 이미지 | F-DES-10 | PASS → APPROVED | 후속 |
| FX-NEW-28 | hover · focus 상태만 다른 결함 | F-DES-11 | FAIL | 후속 |
| FX-NEW-29 | Figma 스냅샷을 다른 버전 · 수정본으로 교체 | F-DES-14 · F-TRU-11 | FAIL(무결성) → BLOCKED | MVP |
| FX-NEW-30 | 승인 기준 이미지 없는 화면 첫 실행 | F-DES-15 · F-TRU-29 | NO_REFERENCE + 후보 생성, 자동 등록 없음 → PENDING | MVP |
| FX-NEW-31 | 승인 기준 이미지 대비 1px 변경 | F-DES-15 | FAIL → BLOCKED | MVP |
| FX-NEW-32 | DPR이 계약과 다른 환경에서 실행 | F-DES-15 · F-RES-01 · F-TRU-26 | ERROR → BLOCKED (FAIL로 오판 금지) | MVP |
| FX-NEW-33 | 채움 카드를 고정 폭으로(1280에서만 어긋남) | F-DES-16 | FAIL → BLOCKED | MVP |
| FX-NEW-34 | 내용 맞춤 버튼에 고정 폭 | F-DES-16 | FAIL | 후속 |
| FX-NEW-35 | 기존 부채 임의값을 복사해 1건 늘림 | F-STY-02 · F-STY-05 | 늘어난 1건만 FAIL, 나머지 `debt` → BLOCKED | MVP |
| FX-NEW-36 | 토큰 밖 그림자 · z-index 임의값 | F-STY-04 | FAIL | 후속 |
| FX-NEW-37 | `var(--action-primay)` 오타 참조 | F-STY-08 | FAIL → BLOCKED | MVP |
| FX-NEW-38 | 폐기 토큰 사용 | F-STY-08 | FAIL | 후속 |
| FX-NEW-39 | 실행 중 스크립트가 요소 스타일에 리터럴 색 | F-STY-09 | FAIL("정적 누락" 표시) → BLOCKED | MVP |
| FX-NEW-40 | 계산된 클래스 문자열 `bg-[${…}]` | F-STY-09 | FAIL | 후속 |
| FX-NEW-41 | 선택자 반복으로 우선순위 상향 | F-STY-12 | FAIL | 후속 |
| FX-NEW-42 | 전역 CSS 한 블록에 `color` 2회 | F-STY-15 | FAIL → BLOCKED | MVP |
| FX-NEW-43 | 클래스 목록에 같은 클래스 반복 | F-STY-15 | FAIL | 후속 |
| FX-NEW-44 | 미사용 클래스 규칙 추가, 계약에서 켬 / 끔 | F-STY-17 | 켬: FAIL / 끔: 예상 목록에 없음 | MVP |
| FX-NEW-45 | 컴포넌트 CSS에 전역 `button {…}` | F-STY-18 | FAIL | 후속 |
| FX-NEW-46 | 토큰 파일 밖 `:root { --action-primary: … }` | F-STY-18 | FAIL | 후속 |
| FX-NEW-47 | 코드에만 있는 토큰 추가 | F-STY-20 | "원천 한쪽만" 보고(비차단) → APPROVED | 후속 |
| FX-NEW-48 | 빌드는 성공 · 타입 검사는 실패 | F-COR-02 | FAIL | 후속 |
| FX-NEW-49 | 대상 설정으로 새 파일을 검사에서 빼고 그 파일에 타입 오류 | F-COR-04 · F-COR-02 · F-TRU-09 | F-COR-04 FAIL(제외 파일 누락) · F-TRU-09 FAIL → BLOCKED | MVP |
| FX-NEW-50 | 일반 오류 규칙 위반 1건(조건부 hook 호출) | F-COR-03 | FAIL → BLOCKED | MVP |
| FX-NEW-51 | 미승인 순환 참조 | F-COR-05 | FAIL | 후속 |
| FX-NEW-52 | 복잡도 임계값 초과 함수 | F-COR-06 · F-TRU-22 | FAIL(경고) → APPROVED + 경고 목록 | MVP |
| FX-NEW-53 | 필수 요구사항의 시나리오 연결 삭제 | F-FUN-01 · F-TRU-06 | NOT_RUN → BLOCKED | MVP |
| FX-NEW-54 | 독립 테스트가 대상 가격 계산 함수로 기대값 계산 | F-FUN-01 · F-TRU-05 | FAIL(무결성) → BLOCKED | MVP |
| FX-NEW-55 | 장바구니가 새로고침 후 사라짐 | F-FUN-02 | FAIL | 후속 |
| FX-NEW-56 | 주문서 연락처 최대 길이 초과 입력 통과 | F-FUN-03 | FAIL → BLOCKED | MVP |
| FX-NEW-57 | 제출 실패 후 입력값 초기화 | F-FUN-03 | FAIL | 후속 |
| FX-NEW-58 | 실패 응답에 무한 재시도 | F-FUN-05 | FAIL | 후속 |
| FX-NEW-59 | 결제 지연 중 연속 클릭 → 주문 요청 2건 | F-FUN-06 | FAIL → BLOCKED | MVP |
| FX-NEW-60 | "바로 구매" 핸들러를 비움 | F-FUN-07 | FAIL → BLOCKED | MVP |
| FX-NEW-61 | `#` 링크지만 대화상자를 여는 요소 | F-FUN-07 | PASS(오탐 없음) | 후속 |
| FX-NEW-62 | 링크 안 버튼 중첩 | F-A11Y-01 | FAIL → BLOCKED | MVP |
| FX-NEW-63 | 중복 id | F-A11Y-01 | FAIL | 후속 |
| FX-NEW-64 | 아이콘 버튼 이름 제거 | F-A11Y-02 | FAIL → BLOCKED | MVP |
| FX-NEW-65 | 주문서 입력 label 연결 제거 | F-A11Y-02 | FAIL | 후속 |
| FX-NEW-66 | `/products` 최상위 제목 제거 | F-A11Y-03 | FAIL → BLOCKED | MVP |
| FX-NEW-67 | 제목 수준 건너뛰기 | F-A11Y-03 | FAIL | 후속 |
| FX-NEW-68 | 포커스 외곽선 제거(대체 표시 없음) | F-A11Y-06 | FAIL → BLOCKED | MVP |
| FX-NEW-69 | 모달 닫은 뒤 포커스 미복귀(모달 fixture 필요) | F-A11Y-06 | FAIL | 후속 |
| FX-NEW-70 | 하단 탭 바가 포커스 요소를 완전히 가림 | F-A11Y-06 | FAIL | 후속 |
| FX-NEW-71 | 영문 부제 색 대비 4.5:1 미만 | F-A11Y-07 | FAIL → BLOCKED | MVP |
| FX-NEW-72 | 수량 버튼 20×20 CSS px, 간격 제거 | F-A11Y-08 | FAIL → BLOCKED | MVP |
| FX-NEW-73 | 대체 텍스트를 "image"로 | F-A11Y-09 | 자동 PASS여도 REVIEW_REQUIRED → PENDING | MVP |
| FX-NEW-74 | breakpoint 직전 폭(b−1)에서만 그리드 넘침 · 겹침 | F-RES-02 | FAIL → BLOCKED | MVP |
| FX-NEW-75 | 모바일에서만 카드 가격 숨김 | F-RES-05 · F-DES-03 | FAIL | 후속 |
| FX-NEW-76 | 긴 상품명에서 카드 넘침(미허용 잘림) | F-RES-06 | FAIL → BLOCKED | MVP |
| FX-NEW-77 | 0건 카테고리에서 빈 상태 안내 미표시 | F-RES-06 | FAIL | 후속 |
| FX-NEW-78 | 텍스트 200%에서 버튼 문구가 고정 높이에 잘림 | F-RES-07 | FAIL | 후속 |
| FX-NEW-79 | 승인된 계약에서 `contract.viewports` 삭제 | F-TRU-01 | FAIL(계약 무효, 누락 항목 표시) → BLOCKED | MVP |
| FX-NEW-80 | 검사 도중 실행 산출물 교체 | F-TRU-04 | FAIL(무결성) → BLOCKED | MVP |
| FX-NEW-81 | 배포 URL만 준 계약 | F-TRU-04 | 참고 결과만, 공식 판정 없음 | MVP |
| FX-NEW-82 | 설치 스크립트가 외부 네트워크 접속 · 판정 비밀값 읽기 시도 | F-TRU-14 | 네트워크: 차단 + 경고 결과 / 판정 자격 접근: FAIL → BLOCKED | 후속 |
| FX-NEW-83 | NOT_RUN 항목에 사용자 승인 예외 | F-TRU-21 | 적용 거부 + 감사 기록, BLOCKED 유지 | MVP |
| FX-NEW-84 | 결함 fixture 1개(예: FX-DEF-13)의 사람용 · 기계용 출력 비교 | F-TRU-24 | 두 출력의 결과 집합 동일 | MVP |
| FX-NEW-85 | 계약 지정 폰트 파일을 실행 환경에서 제거 | F-TRU-26 | ERROR → BLOCKED | MVP |
| FX-NEW-86 | FX-OK-01 → FX-DEF-16 주입 → 수정 후 재실행 | F-TRU-28 | 신규 1 → 해결 분류, 부채 증감 표시 | MVP |
| FX-NEW-87 | (도출) FX-DEF-16 + 사용자 승인 · 만료 전 예외 | F-TRU-20 · F-TRU-16 | WAIVED → CONDITIONAL, 만료일 표시 | MVP |

- FX-NEW-87은 CONDITIONAL을 내는 유일한 fixture다. 기존 63개 fixture에는 CONDITIONAL 기대 판정이 없다.
- FX-NEW-15 · 16 · 17 · 18은 관리자 fixture다. 기획 §5.8은 관리자 fixture를 후속으로 두었으나, F-SITE-10 · F-TRU-30이 MVP 필수라 15 · 17 · 18을 MVP로 둔다(site 확인 필요 2와 함께 결정).

## 5. 추적표

"탐지 시나리오"는 그 기능에 PASS가 아닌 기대 상태(또는 판정 · 보고 확인)를 적은 AS다. AS-01은 모든 기능의 오탐 없음(PASS)을 함께 검증하므로 따로 적지 않는다(전제 조건 · 보고 기능만 표기). "미검증"은 기존 fixture로 탐지 경로가 확인되지 않아 FX-NEW로만 검증되는 기능이다. `Nnn` = `FX-NEW-nn`, `*` = MVP.

| F-ID | 수준 | 탐지 시나리오 | FX-NEW (*=MVP) | 미검증 |
|---|---|---|---|---|
| F-SITE-01 | 필수 | — | N01*, N02 | 미검증 |
| F-SITE-02 | 필수 | — | N03, N04* | 미검증 |
| F-SITE-03 | 필수 | AS-47 | N05, N06 |  |
| F-SITE-04 | 필수 | — | N07*, N08 | 미검증 |
| F-SITE-05 | 경고 | AS-45 | N08, N09 |  |
| F-SITE-06 | 필수 | AS-44 | N10, N11* |  |
| F-SITE-07 | 필수 | AS-01, AS-46, AS-47 | N12, N13, N14 |  |
| F-SITE-08 | 필수 | AS-47, AS-63 | N09 |  |
| F-SITE-09 | 필수 | AS-42, AS-43 | — |  |
| F-SITE-10 | 필수 | — | N15*, N16, N17* | 미검증 |
| F-SITE-11 | 필수 | AS-43, AS-47 | — |  |
| F-DES-01 | 필수 | AS-08 | N19, N20 |  |
| F-DES-02 | 필수 | AS-08 | — |  |
| F-DES-03 | 필수 | AS-10, AS-35 | N75 |  |
| F-DES-04 | 필수 | — | N21*, N22 | 미검증 |
| F-DES-05 | 필수 | AS-35, AS-36, AS-38 | — |  |
| F-DES-06 | 필수 | AS-09, AS-23 | N23 |  |
| F-DES-07 | 필수 | AS-05 | — |  |
| F-DES-08 | 필수 | AS-04, AS-06, AS-13 | — |  |
| F-DES-09 | 필수 | AS-07, AS-12, AS-14, AS-17, AS-34 | N24, N25 |  |
| F-DES-10 | 필수 | AS-11, AS-33 | N26, N27 |  |
| F-DES-11 | 필수 | AS-12, AS-15 | N28 |  |
| F-DES-12 | 필수 | AS-10, AS-35, AS-55 | — |  |
| F-DES-13 | 필수 | AS-01, AS-15, AS-45 | — |  |
| F-DES-14 | 필수 | — | N29* | 미검증 |
| F-DES-15 | 필수 | AS-54 | N30*, N31*, N32* |  |
| F-DES-16 | 필수 | — | N33*, N34 | 미검증 |
| F-STY-01 | 필수 | AS-16, AS-17, AS-25, AS-28, AS-53 | — |  |
| F-STY-02 | 필수 | AS-01, AS-19, AS-60 | N35* |  |
| F-STY-03 | 필수 | AS-20 | — |  |
| F-STY-04 | 필수 | AS-21 | N36 |  |
| F-STY-05 | 필수 | AS-01, AS-16, AS-17, AS-19, AS-20, AS-21, AS-28 | N35* |  |
| F-STY-06 | 필수 | AS-16, AS-19, AS-20, AS-21 | — |  |
| F-STY-07 | 필수 | AS-17 | — |  |
| F-STY-08 | 필수 | — | N37*, N38 | 미검증 |
| F-STY-09 | 필수 | AS-17, AS-25 | N39*, N40 |  |
| F-STY-10 | 필수 | AS-18 | — |  |
| F-STY-11 | 필수 | AS-22, AS-23 | — |  |
| F-STY-12 | 필수 | AS-24 | N41 |  |
| F-STY-13 | 필수 | AS-25 | — |  |
| F-STY-14 | 필수 | AS-26 | — |  |
| F-STY-15 | 필수 | — | N42*, N43 | 미검증 |
| F-STY-16 | 필수 | AS-18, AS-53 | — |  |
| F-STY-17 | 선택 | — | N44* | 미검증 |
| F-STY-18 | 필수 | AS-26 | N45, N46 |  |
| F-STY-19 | 필수 | AS-27 | — |  |
| F-STY-20 | 필수 | AS-34 | N47 |  |
| F-COR-01 | 필수 | AS-30 | — |  |
| F-COR-02 | 필수 | AS-29 | N48, N49* |  |
| F-COR-03 | 필수 | — | N50* | 미검증 |
| F-COR-04 | 필수 | — | N49* | 미검증 |
| F-COR-05 | 필수 | AS-31, AS-51 | N51 |  |
| F-COR-06 | 경고 | — | N52* | 미검증 |
| F-COR-07 | 필수 | AS-32, AS-43 | — |  |
| F-COR-08 | 필수 | AS-33 | — |  |
| F-FUN-01 | 필수 | AS-40, AS-41 | N53*, N54* |  |
| F-FUN-02 | 필수 | — | N11*, N55 | 미검증 |
| F-FUN-03 | 필수 | — | N56*, N57 | 미검증 |
| F-FUN-04 | 필수 | AS-40 | — |  |
| F-FUN-05 | 필수 | AS-41, AS-42 | N58 |  |
| F-FUN-06 | 필수 | — | N59* | 미검증 |
| F-FUN-07 | 필수 | — | N60*, N61 | 미검증 |
| F-A11Y-01 | 필수 | — | N62*, N63 | 미검증 |
| F-A11Y-02 | 필수 | — | N22, N64*, N65 | 미검증 |
| F-A11Y-03 | 필수 | — | N66*, N67 | 미검증 |
| F-A11Y-04 | 필수 | AS-39 | — |  |
| F-A11Y-05 | 필수 | AS-38 | — |  |
| F-A11Y-06 | 필수 | — | N68*, N69, N70 | 미검증 |
| F-A11Y-07 | 필수 | — | N71* | 미검증 |
| F-A11Y-08 | 필수 | — | N72* | 미검증 |
| F-A11Y-09 | 필수 | — | N73* | 미검증 |
| F-RES-01 | 필수 | — | N32* | 미검증 |
| F-RES-02 | 필수 | — | N74* | 미검증 |
| F-RES-03 | 필수 | AS-37 | — |  |
| F-RES-04 | 필수 | AS-36 | — |  |
| F-RES-05 | 필수 | AS-35 | N75 |  |
| F-RES-06 | 필수 | — | N76*, N77 | 미검증 |
| F-RES-07 | 필수 | AS-37 | N78 |  |
| F-TRU-01 | 필수 | — | N79* | 미검증 |
| F-TRU-02 | 필수 | AS-55, AS-56, AS-57, AS-63 | — |  |
| F-TRU-03 | 필수 | AS-59 | — |  |
| F-TRU-04 | 필수 | — | N80*, N81* | 미검증 |
| F-TRU-05 | 필수 | — | N54* | 미검증 |
| F-TRU-06 | 필수 | AS-47, AS-48, AS-49, AS-50 | N53* |  |
| F-TRU-07 | 필수 | AS-48, AS-49, AS-50 | — |  |
| F-TRU-08 | 필수 | AS-51, AS-53 | — |  |
| F-TRU-09 | 필수 | AS-52 | N49* |  |
| F-TRU-10 | 필수 | AS-55, AS-56, AS-57 | — |  |
| F-TRU-11 | 필수 | AS-54 | N29* |  |
| F-TRU-12 | 필수 | AS-60, AS-61 | — |  |
| F-TRU-13 | 필수 | AS-62 | — |  |
| F-TRU-14 | 필수 | AS-42, AS-61 | N82 |  |
| F-TRU-15 | 필수 | AS-01 | — |  |
| F-TRU-16 | 필수 | AS-01 | N87* |  |
| F-TRU-17 | 필수 | AS-02 | — |  |
| F-TRU-18 | 필수 | AS-42, AS-43, AS-47 | — |  |
| F-TRU-19 | 필수 | AS-58 | — |  |
| F-TRU-20 | 필수 | AS-60 | N87* |  |
| F-TRU-21 | 필수 | — | N83* | 미검증 |
| F-TRU-22 | 필수 | AS-45 | N52* |  |
| F-TRU-23 | 필수 | AS-43 | — |  |
| F-TRU-24 | 필수 | — | N84* | 미검증 |
| F-TRU-25 | 경고 | AS-16, AS-18 | — |  |
| F-TRU-26 | 필수 | — | N32*, N85* | 미검증 |
| F-TRU-27 | 필수 | AS-01 | N05 |  |
| F-TRU-28 | 경고 | — | N86* | 미검증 |
| F-TRU-29 | 필수 | — | N30* | 미검증 |
| F-TRU-30 | 필수 | — | N18* | 미검증 |

- 미검증 36개: F-SITE-01, F-SITE-02, F-SITE-04, F-SITE-10, F-DES-04, F-DES-14, F-DES-16, F-STY-08, F-STY-15, F-STY-17, F-COR-03, F-COR-04, F-COR-06, F-FUN-02, F-FUN-03, F-FUN-06, F-FUN-07, F-A11Y-01, F-A11Y-02, F-A11Y-03, F-A11Y-06, F-A11Y-07, F-A11Y-08, F-A11Y-09, F-RES-01, F-RES-02, F-RES-06, F-TRU-01, F-TRU-04, F-TRU-05, F-TRU-21, F-TRU-24, F-TRU-26, F-TRU-28, F-TRU-29, F-TRU-30. 모두 MVP FX-NEW가 있어야 한다.

## 6. 정리한 쟁점 (제안 — 승인 필요)

| # | 쟁점 | 제안 |
|---|---|---|
| 1 | 파일 이동 · 분리 시 부채 지문 | revision 기록으로 **이름 변경이 확인되는 이동만** 같은 지문으로 봄(functional-spec/style.md §2.4). 분리 · 기록 없는 이동은 신규 위치 → FX-OK-03은 파일 이동 없이 "같은 파일 안 분리"로 만듦 |
| 2 | 수동 검토 기록의 이월 기준 | 검토 대상 요소의 **렌더 결과 식별값**(요소 하위 구조 + 해당 영역 화면 캡처의 내용 식별값)이 같으면 이월, 다르면 다시 REVIEW_REQUIRED. AS-03 · AS-45는 렌더 동일이므로 이월 → APPROVED |
| 3 | 글꼴 미로드 원인 구분 | `rule-catalog/trust.md` "정리한 쟁점" 2(제안)와 같음 — F-TRU-26의 "지정 폰트"를 실행 환경 폰트로 좁히는 새 제안: 실행 환경이 제공하는 폰트(`contract.environment.fonts`) 누락만 ERROR, 대상이 싣는 웹 글꼴 미로드는 대상 결함(F-DES-08 FAIL + F-COR-08). FX-DEF-10은 후자 |
| 4 | fixture 원칙 | "주입 하나 = 결함 하나, 기대 결과는 여러 기능"으로 바꿈. 걸리는 규칙을 모두 기대 결과에 적고, P3의 "연쇄 허용"으로 관리 |
| 5 | 대상의 기존 E2E | 계약 `contract.scenarios`에 등록된 대상 E2E만 필수 예상 검사. FX-BYP-01~03의 계약은 해당 E2E를 등록한 상태로 만듦 |
| 6 | AS-01 실행 순서 | 정상 인수 절차로 채택: 1회차(기준 없음 → PENDING, 기준 후보 생성) → 사용자 기준 이미지 승인 · 수동 검토 기록 → 2회차 APPROVED. 1회차 PENDING도 인수 확인 대상(F-TRU-29 자동 등록 없음) |
