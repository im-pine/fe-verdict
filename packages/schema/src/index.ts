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
