/** 개별 상태 8종 (verdict-and-data §2) */
export const STATUSES = [
  "PASS",
  "FAIL",
  "ERROR",
  "NOT_RUN",
  "NO_REFERENCE",
  "REVIEW_REQUIRED",
  "NOT_APPLICABLE",
  "WAIVED",
] as const;
export type Status = (typeof STATUSES)[number];

/** 전체 판정 4종 — 앞선 것이 이김 (verdict-and-data §3) */
export const VERDICTS = ["BLOCKED", "PENDING", "CONDITIONAL", "APPROVED"] as const;
export type Overall = (typeof VERDICTS)[number];

/** 차단 수준. 판정에 영향을 주는 것은 required뿐 */
export type Level = "required" | "warning" | "optional";

/** 규칙 하나 × 대상 단위 하나 */
export interface CheckKey {
  ruleId: string;
  /** 대상 단위 식별 (예: `screen:/products@1440` · `src:app/page.tsx` · `run`) */
  unit: string;
}

export interface Expectation extends CheckKey {
  level: Level;
}

export interface Result extends CheckKey {
  status: Status;
  /** 재시도에서만 통과 */
  flaky?: boolean;
  /** 부채 지문 (규칙 ID + 정규화 위치 + 속성, 연속값은 값 제외) */
  fingerprint?: string;
  /** 연속값 규칙의 위반 크기 (클수록 나쁨). 부채 악화 판정에 씀 */
  metric?: number;
  /** NOT_APPLICABLE의 승인된 사유 */
  notApplicableReason?: string;
  expected?: unknown;
  actual?: unknown;
  message?: string;
  /** 같은 위반 · 원인 결과 연결 */
  related?: string[];
  evidence?: string[];
}

export interface Waiver extends CheckKey {
  reason: string;
  approver: string;
  approvedAt: string;
  expiresAt: string;
}

export interface DebtEntry {
  fingerprint: string;
  /** 기준 시점의 위반 크기 (연속값 규칙만) */
  metric?: number;
}

export interface DebtBaseline {
  revision: string;
  entries: DebtEntry[];
}

/** 판정 후 결과: 원래 상태와 적용된 처리를 함께 남김 */
export interface JudgedResult extends Result {
  level: Level;
  originalStatus: Status;
  debt: boolean;
  waiver?: Waiver;
}

export interface Reason {
  overall: Overall;
  code: string;
  message: string;
  keys?: CheckKey[];
}

export interface Verdict {
  overall: Overall;
  /** 해당하는 모든 사유 (판정과 관계없이) */
  reasons: Reason[];
  results: JudgedResult[];
  warnings: JudgedResult[];
  debts: JudgedResult[];
  resolvedDebts: DebtEntry[];
  waived: JudgedResult[];
}

// ── 디자인 스냅샷 (design-sources.md §3) ──

export const DESIGN_SNAPSHOT_FORMAT = "fe-verdict.design-snapshot/1";

export type Capability =
  "geometry" | "styles" | "textMetrics" | "tokenRefs" | "tokenNames" | "raster" | "layout" | "components";
export type CapabilityLevel = "full" | "partial" | "none";

/** 프레임 원점 기준 CSS px */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DesignText {
  content: string;
  family: string;
  weight: number;
  /** px */
  size: number;
  /** px. 원천이 자동 행간이면 없음 */
  lineHeight?: number;
  /** px */
  letterSpacing: number;
  /** #rrggbb 또는 #rrggbbaa */
  color?: string;
  /** 원천 표기 그대로 (환산 전) */
  raw: Record<string, unknown>;
}

export interface DesignNode {
  /** 프레임 안에서 유일한 경로 (예: `Grid/Row 1/Card 1`) */
  id: string;
  parent?: string;
  kind: "group" | "text" | "shape" | "image" | "other";
  name: string;
  box: Box;
  visible: boolean;
  opacity: number;
  fill?: string;
  /** 모서리 반경 [좌상, 우상, 우하, 좌하] px */
  radius?: [number, number, number, number];
  text?: DesignText;
}

export interface DesignFrame {
  id: string;
  name: string;
  width: number;
  height: number;
  nodes: DesignNode[];
}

export interface DesignSnapshot {
  format: typeof DESIGN_SNAPSHOT_FORMAT;
  source: { tool: string; adapter: string; fileName: string; contentHash: string };
  capabilities: Record<Capability, CapabilityLevel>;
  frames: DesignFrame[];
}

// ── 엔진 관측 결과 (엔진은 관측만, 상태는 core가 부여) ──

export interface Viewport {
  width: number;
  height: number;
  deviceScaleFactor: number;
}

/** 디자인 노드 ↔ 화면 요소 매핑 (승인된 계약의 contract.design.mappings) */
export interface Mapping {
  node: string;
  selector: string;
  /** 같은 선택자가 여럿이면 표시 문구(공백 정리 후)가 같은 요소 */
  text?: string;
  /** 위 조건으로 고른 뒤 몇 번째 (0부터) */
  index?: number;
  /** text = 가로는 글자 상자 · 세로는 줄 상자 (디자인 노드가 글자일 때, S-1) */
  measure?: "box" | "text";
}

export interface ComputedStyleObs {
  fontFamily: string;
  fontWeight: number;
  fontSize: number;
  /** px. `normal`이면 없음 */
  lineHeight?: number;
  letterSpacing: number;
  color: string;
  backgroundColor: string;
  radius: [number, number, number, number];
}

export interface ElementObservation {
  node: string;
  /** 조건에 맞은 요소 수 */
  matched: number;
  /** 문서 기준 경계 상자. 글자 노드는 가로 = 글자 상자, 세로 = 줄 상자 */
  box?: Box;
  style?: ComputedStyleObs;
  /** 실제로 글자를 그린 글꼴 (CDP platform fonts) */
  renderedFonts?: string[];
}

export interface ScreenObservation {
  route: string;
  viewport: Viewport;
  elements: ElementObservation[];
  /** 전체 페이지 캡처 파일 (결과 폴더 기준) · SHA-256 */
  screenshot?: { file: string; sha256: string };
  error?: string;
}

export type StyleGroup = "color" | "spacing" | "layout_size" | "typography" | "decoration" | "other";

export interface StyleFinding {
  file: string;
  line: number;
  column: number;
  candidate: string;
  /** arbitrary-value · arbitrary-property · non-project-theme-color */
  form: string;
  group: StyleGroup;
  raw: string;
  declarations: string[];
  tokenSuggestions: string[];
}

export interface StyleObservation {
  tailwindVersion: string;
  files: string[];
  findings: StyleFinding[];
  error?: string;
}

export interface EnvRecord {
  image: string;
  arch: string;
  node: string;
  browser?: string;
  sourceRevision: string;
  timezone: string;
  locale: string;
}

export interface Observations {
  env: EnvRecord;
  screens: ScreenObservation[];
  style?: StyleObservation;
  /** 단계 실패 (설치 · 빌드 · 기동 등) */
  errors: { stage: string; message: string }[];
}
