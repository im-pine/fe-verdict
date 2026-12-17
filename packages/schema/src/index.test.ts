import { describe, expect, it } from "vitest";
import { STATUSES, VERDICTS } from "./index.js";

describe("schema 상수", () => {
  it("개별 상태 8종 · 전체 판정 4종", () => {
    expect(STATUSES).toHaveLength(8);
    expect(VERDICTS).toEqual(["BLOCKED", "PENDING", "CONDITIONAL", "APPROVED"]);
  });
});
