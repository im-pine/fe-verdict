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
