import { describe, expect, it } from "vitest";
import { renderReport } from "./index.js";

describe("HTML 보고", () => {
  it("판정 · 사유 · 연쇄를 나누고 입력 문자열은 이스케이프", () => {
    const html = renderReport({
      runId: "run-1",
      startedAt: "t",
      contract: { path: "c.yaml", contentHash: "a".repeat(64) },
      env: { arch: "arm64" },
      engineErrors: [],
      screenshots: [],
      levels: [],
      verdict: {
        overall: "BLOCKED",
        reasons: [{ overall: "BLOCKED", code: "FAIL", message: "필수 항목 실패", keys: [{ ruleId: "R", unit: "u" }] }],
        results: [
          {
            ruleId: "R",
            unit: "u1",
            status: "FAIL",
            level: "required",
            originalStatus: "FAIL",
            debt: false,
            message: "<b>x</b>",
          },
          {
            ruleId: "R",
            unit: "u2",
            status: "FAIL",
            level: "required",
            originalStatus: "FAIL",
            debt: false,
            related: ["u1"],
          },
        ],
        warnings: [],
        debts: [],
        resolvedDebts: [],
        waived: [],
      },
    });
    expect(html).toContain(">BLOCKED<");
    expect(html).toContain("원인 (1)");
    expect(html).toContain("연쇄 (1)");
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(html).not.toContain("<b>x</b>");
  });
});
