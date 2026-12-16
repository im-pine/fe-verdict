# 정적 코드 품질 보안 빌드 검증과 신뢰 경계

## 어떤 정적 기준을 실행 가능한 규칙으로 만들 것인가

### Takeaway
문법·타입·빌드·금지된 의존 방향처럼 판정 가능한 계약은 차단 규칙으로, 복잡도·중복처럼 맥락 의존적인 지표는 우선 경고로 구분한다. 아래 임계치는 외부 표준이 아닌 제품 정책 제안이며 프로젝트 프로필로 확정해야 한다.

### Cited Findings
- TypeScript strict는 엄격한 타입 검사군을 활성화한다. 컴파일러와 설정을 고정해 타입 검사 결과를 수집할 수 있다. [TypeScript strict](https://www.typescriptlang.org/tsconfig/strict.html)
- typescript-eslint는 Promise 처리와 unsafe assignment 등 규칙을 제공하며, ban-ts-comment로 타입 검사 억제 주석을 금지하거나 설명을 요구할 수 있다. [규칙 목록](https://typescript-eslint.io/rules/), [ban-ts-comment](https://typescript-eslint.io/rules/ban-ts-comment/)
- npm ci는 lockfile과 package.json이 맞지 않으면 실패하고 manifest/lockfile을 수정하지 않는다. [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/)
- Semgrep taint analysis는 source, propagation, sink 등으로 데이터 흐름을 모델링한다. [Semgrep](https://docs.semgrep.dev/writing-rules/data-flow/taint-mode/overview)
- 정적 보안 분석은 false positive와 false negative가 가능하다. 결과 없음은 취약점 부재 증명이 아니다. [OWASP](https://community.owasp.org/controls/Static_Code_Analysis)
- Stryker는 코드에 변이를 넣어 테스트가 이를 탐지하는지 검사한다. 커버리지는 테스트 검증문의 실효성을 충분히 나타내지 않는다. [Stryker](https://stryker-mutator.io/docs/)

### Inferences
구체적 초기 규칙 제안:

| ID/영역 | 실행 방법 | 초기 판정 정책 | 증거와 한계 |
|---|---|---|---|
| BUILD-001 재현 가능한 설치/빌드 | 고정 Node·패키지 관리자·lockfile로 clean install 후 배포 빌드 | 설치·빌드 오류 0, 산출물 존재 | 명령/버전/로그/산출물 해시. 임의 npm script 성공 코드만 신뢰하지 말고 산출물을 실행 검증 |
| TYPE-001 타입 정확성 | TypeScript 또는 프레임워크 전용 타입 검사, strict 프로필 | 대상 소스 전체 검사, 진단 0 | 검사 파일 manifest와 진단 위치. 빌드 성공과 타입 성공은 별도 |
| TYPE-002 타입 우회 | AST로 @ts-ignore/@ts-nocheck/무제한 any·강제 단언 정책 검사 | 미승인 억제 0; any는 프로젝트별 허용 범위 | 합법적인 외부 경계·타입 테스트 예외는 별도 승인 |
| CODE-001 명백한 오류 | ESLint/typescript-eslint/프레임워크 lint | 확정된 오류 규칙 위반 0 | rule ID, 파일·행·열, 메시지 |
| CODE-002 비동기 처리 | no-floating-promises 등 정적 검사 + 경쟁 상태 동적 테스트 | 지정 규칙 위반 0, 늦은 응답이 최신 상태 덮어쓰기 0 | Promise 문법 규칙만으로 모든 경쟁 상태는 검출 불가 |
| ARCH-001 의존 구조 | import graph 생성, 순환/허용 계층 검증 | 금지 계층 참조와 허용되지 않은 cycle 0 | 위반 경로. 동적 import도 지원 범위 명시 |
| MAINT-001 복잡도·중복·미사용 | AST 지표와 graph 도구 | 초기 경고 및 변경분 악화 추적 | 숫자로 구조의 적절성을 확정하지 않음 |
| STYLE-001 스타일 규칙 | Stylelint 및 CSS AST | 지정 오류 규칙 0; !important·전역 선택자는 정책별 | 실제 cascade 충돌은 동적 비교 필요 |
| SEC-001 위험 데이터 흐름 | Semgrep 또는 동등 SAST로 외부 입력→HTML sink 추적 | 선택된 고신뢰 보안 규칙 위반은 차단, 의심 사례 검토 | sink 위치/경로; 프레임워크 sanitizer 모델 검증 필요 |
| SEC-002 비밀정보 | 소스와 배포 번들 secret scan | 실제 비밀키 노출 0; 후보는 검토 상태 | 값 자체 대신 마스킹된 fingerprint 저장; 공개 client ID와 구분 |
| SEC-003 의존 취약점 | lockfile 기반 SCA + DB 버전/시각 기록 | 승인되지 않은 심각 취약점은 정책에 따라 차단 | severity만으로 실제 도달 가능성 단정 금지 |
| SEC-004 민감정보 처리 | 저장소·URL·로그로 민감 데이터 흐름 검사 + 브라우저 검증 | 지정 민감값 유출 0 | 허용 데이터 분류표 필요 |
| TEST-001 테스트 실효성 | 핵심 요구사항별 독립 테스트 + 선택적 mutation testing | 필수 시나리오 완료/통과 100%; 변이 생존 검토 | 코드 coverage나 mutation 100%만으로 요구사항 충족 보장 불가 |
| TEST-002 검사 누락 | 테스트 수·대상 파일·skip·only·todo 기록 | 필수 검사 skip/미실행 0 | 사전에 선언된 expected test manifest와 대조 |

구현 방향: 기존 엔진을 다시 만들기보다 adapter로 감싼다. 실행기 → 원시 결과 수집 → 공통 finding 형식 → 버전 있는 규칙 카탈로그 → 결정적 정책 판정 → 증거 보고서. AST 기반 사용자 규칙은 누락된 조직 규칙에 한정한다. 설계의 적절성 등 자동 측정에 환원되지 않는 항목은 사람 검토로 유지한다.

### Gaps
프레임워크와 대상 리포지터리가 없어 정확한 명령/규칙 세트/성능 비용/오탐률은 확정하지 않았다. 보안은 별도 전문 검증 전체를 대체하지 않는다.

## Qodana에서 무엇을 참고하고 무엇을 직접 설계해야 하는가

### Takeaway
Qodana의 핵심 참고점은 inspection profile, quality gate, baseline, SARIF 결과 연결이다. Qodana 하나로 디자인·기능·접근성 전체를 검증할 수 있다고 설명하지 않는다.

### Cited Findings
- Qodana는 문제 수와 심각도 등 quality gate를 제공하며 실패 시 exit code 255로 CI를 실패시킬 수 있다. [Quality gate](https://www.jetbrains.com/help/qodana/quality-gate.html)
- baseline은 결과를 new/unchanged/absent로 구분한다. 새 문제를 baseline에 추가하면 unchanged로 바뀔 수 있다. [Baseline](https://www.jetbrains.com/help/qodana/baseline.html)
- Qodana는 SARIF 보고서를 내며 설정 오류 관련 sanity 결과도 별도 속성으로 기록한다. [Output files](https://www.jetbrains.com/help/qodana/qodana-inspection-output.html)
- IDE와 Qodana의 plugin 설정 차이로 결과가 달라질 수 있다. [IDE integration](https://www.jetbrains.com/help/qodana/qodana-ide-plugin.html)

### Inferences
- baseline 통과는 기존 결함 없음이 아니라 승인된 기존 부채를 제외한 정책 통과이다. 신규 결과물 인수에서는 전체 오류 기준, 레거시 개선에서는 전체+신규 기준을 구분한다.
- AI가 baseline을 재생성하거나 gate threshold를 올려 해결로 보고하지 못하도록 정책 변경은 소스 수정과 분리한다.
- 검사 버전, profile, plugin, 분석 대상, baseline hash를 보고서에 저장해야 두 실행의 비교가 의미 있다.
- 자체 도구는 vendor-neutral rule ID와 정책 severity를 둬서 분석기별 severity 명칭을 무조건 같게 취급하지 않는다.
- exit 0뿐 아니라 report schema 유효성, sanity 오류, 검사 완료, 대상 수를 확인한다.

### Gaps
공식 문서끼리 baseline 임계치 설명에 차이가 있다. quality-gate 페이지는 new 합계를, configuration-reference는 new+absent를 설명한다. 정확한 동작은 채택 버전으로 fixture 검증 후 adapter 계약으로 고정해야 하며 제품 설명에 한쪽을 무비판적으로 일반화하지 않는다. [Configuration reference](https://www.jetbrains.com/help/qodana/configuration-reference.html)

## AI가 도구를 사용하더라도 검증 기준을 우회하지 못하게 하려면

### Takeaway
결정적인 분석 엔진만으로 우회가 사라지지 않는다. 검사 대상 코드와 검사 정책/실행 권한/증거 저장소를 분리하고, 필수 검사의 실제 수행까지 검증해야 한다.

### Cited Findings
- ESLint noInlineConfig로 소스 안의 inline config를 무시하게 만들 수 있다. unused disable directives 감지도 지원한다. [ESLint configuration](https://eslint.org/docs/latest/use/configure/configuration-files)
- GitHub는 특정 GitHub App의 status check를 요구할 수 있으며 일반 write 권한 주체가 status를 설정할 수 있음을 설명한다. [Protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
- GitHub에서 skipped job은 성공으로 보고되어 required check여도 merge를 막지 않을 수 있다. [Status checks](https://docs.github.com/en/pull-requests/reference/status-checks)

### Inferences
권장 경계:
1. AI는 소스 수정·검사 요청·결과 읽기 가능. 채택된 규칙/threshold/baseline/skip 승인/최종 합격 결과 쓰기는 불가.
2. 정책은 별도 저장소 또는 보호된 revision에서 read-only로 공급. AI가 변경 제안은 가능하지만 적용 권한은 별도.
3. 검사기는 신뢰된 image digest와 고정된 tool dependency로 실행. 대상 repo의 임의 lint script나 plugin을 신뢰된 판정 프로세스에서 실행하지 않는다.
4. build/install은 대상 코드 실행이므로 격리하고 검사 정책·서명키·상태 보고 토큰을 노출하지 않는다. 대상 산출물과 검증 프로세스를 분리.
5. 예상 route/state/test/file manifest와 실행 결과를 대조. 제외·실패·timeout·미지원은 PASS가 아니라 ERROR/NOT_RUN/REVIEW 등으로 기록. 필수 미실행이면 인수 불가.
6. 소스 commit+산출물 hash+규칙 hash+환경+DB snapshot+기준선 hash를 동일 run에 연결. 검사 이후 수정되면 재검증.
7. 결과는 trusted runner가 append-only 저장하고 status를 게시. AI가 작성한 PASS JSON은 판정 근거 아님.
8. 예외는 rule, scope, 이유, 승인자, 만료일로 관리. 임의 인라인 suppression은 거부하거나 미승인으로 차단.
9. 재시도는 횟수·원인·모든 결과를 보존. 통과한 실행만 선택하지 말고 flaky를 별도 상태로 관리.
10. 규칙 자체도 정상/결함 fixture, 분석 범위 테스트, detector regression으로 검증. 검출률과 오탐률은 실제 corpus에서 측정.

권장 공통 결과 필드: rule_id, rule_version, status, severity, confidence, expected, observed, source_location 또는 route/state/viewport, evidence_uri, tool_version, policy_hash, artifact_hash, executed_at, exclusion_reason, waiver_id. confidence와 severity는 별도이며 불확실한 보안 탐지를 확정 결함으로 포장하지 않는다.

보장 문구: '승인된 기준 vX와 지정 환경·시나리오 내에서 필수 검사를 완료하고 통과했다.' '모든 결함이 없으며 우회 불가능하다'는 부적절하다. 모든 권한을 가진 관리자까지 통제하는 절대적 우회 방지가 아니라 구현 AI 권한 범위에서의 우회를 차단한다.

### Gaps
CI 제공자, 권한 모델, 배포 정책이 정해지지 않아 구체적 권한·서명·격리 기술은 후속 설계가 필요하다. 숨긴 테스트만으로 완전한 게임 방지를 주장할 수 없다.
