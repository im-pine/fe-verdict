import { describe, expect, it } from "vitest";
import type { StyleFinding, StyleObservation } from "@fe-verdict/schema";
import { STYLE_RUN_UNIT, evaluateStyle, styleChecks, styleUnit } from "./style.js";

const finding = (file: string, group: StyleFinding["group"], candidate: string, line = 1): StyleFinding => ({
  file,
  line,
  column: 1,
  candidate,
  form: "arbitrary-value",
  group,
  raw: candidate,
  declarations: [],
  tokenSuggestions: [],
});
const obs = (findings: StyleFinding[]): StyleObservation => ({
  tailwindVersion: "4.3.3",
  files: ["a.tsx", "b.tsx"],
  findings,
});

describe("하드코딩 규칙", () => {
  it("파일 × 속성군마다 결과 하나 (위반 없으면 PASS)", () => {
    const rs = evaluateStyle(obs([]), undefined);
    expect(rs).toHaveLength(styleChecks(["a.tsx", "b.tsx"]).length);
    expect(new Set(rs.map((r) => r.status))).toEqual(new Set(["PASS"]));
  });

  it("위반은 속성군 규칙으로 FAIL, 지문은 행 번호와 무관", () => {
    const a = evaluateStyle(obs([finding("a.tsx", "color", "bg-[#fff]", 3)]), undefined);
    const b = evaluateStyle(obs([finding("a.tsx", "color", "bg-[#fff]", 30)]), undefined);
    const fail = a.find((r) => r.unit === styleUnit("a.tsx", "color"));
    expect(fail).toMatchObject({ ruleId: "R-STY-01-01", status: "FAIL" });
    expect(fail?.fingerprint).toBe(b.find((r) => r.unit === styleUnit("a.tsx", "color"))?.fingerprint);
    expect(a.find((r) => r.unit === styleUnit("b.tsx", "color"))?.status).toBe("PASS");
  });

  it("간격 · 레이아웃 크기는 같은 규칙이지만 단위가 따로 (속성군 수준 적용용)", () => {
    const rs = evaluateStyle(obs([finding("a.tsx", "layout_size", "w-[302px]")]), undefined);
    expect(rs.find((r) => r.unit === styleUnit("a.tsx", "layout_size"))).toMatchObject({
      ruleId: "R-STY-02-01",
      status: "FAIL",
    });
    expect(rs.find((r) => r.unit === styleUnit("a.tsx", "spacing"))).toMatchObject({
      ruleId: "R-STY-02-01",
      status: "PASS",
    });
  });

  it("검사 실패 → 규칙마다 실행 전체 단위 ERROR", () => {
    for (const rs of [evaluateStyle(undefined, "build 실패"), evaluateStyle({ ...obs([]), error: "x" }, undefined)]) {
      expect(rs.map((r) => r.ruleId).sort()).toEqual([
        "R-STY-01-01",
        "R-STY-02-01",
        "R-STY-03-01",
        "R-STY-04-01",
        "R-STY-05-01",
      ]);
      expect(rs.every((r) => r.status === "ERROR" && r.unit === STYLE_RUN_UNIT)).toBe(true);
    }
  });
});
