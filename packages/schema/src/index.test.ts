import { describe, expect, it } from "vitest";
import { STATUSES } from "./index.js";

describe("STATUSES", () => {
  it("개별 상태 8종", () => {
    expect(STATUSES).toHaveLength(8);
  });
});
