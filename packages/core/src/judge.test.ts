import { describe, expect, it } from "vitest";
import type { Expectation, Result, Waiver } from "@fe-verdict/schema";
import { judge, type JudgeInput } from "./judge.js";

const NOW = "2026-12-17T00:00:00Z";
const exp = (ruleId: string, level: Expectation["level"] = "required"): Expectation => ({ ruleId, unit: "u", level });
const res = (ruleId: string, status: Result["status"], extra: Partial<Result> = {}): Result => ({
  ruleId,
  unit: "u",
  status,
  ...extra,
});
const input = (p: Partial<JudgeInput>): JudgeInput => ({
  expectations: [],
  results: [],
  waivers: [],
  debtBaseline: { revision: "base", entries: [] },
  now: NOW,
  integrityViolations: [],
  ...p,
});
const waiver = (ruleId: string, expiresAt: string): Waiver => ({
  ruleId,
  unit: "u",
  reason: "r",
  approver: "user",
  approvedAt: "2026-12-01T00:00:00Z",
  expiresAt,
});

// verdict-and-data §3.1 결정 절차 · §2 상태 · §3.2 예외 — 표 그대로
describe("judge — 결정 절차 (§3.1)", () => {
  const cases: [string, Partial<JudgeInput>, string][] = [
    ["필수 모두 PASS → APPROVED", { expectations: [exp("A")], results: [res("A", "PASS")] }, "APPROVED"],
    ["필수 FAIL → BLOCKED", { expectations: [exp("A")], results: [res("A", "FAIL")] }, "BLOCKED"],
    ["필수 ERROR → BLOCKED", { expectations: [exp("A")], results: [res("A", "ERROR")] }, "BLOCKED"],
    ["결과 없음 → NOT_RUN → BLOCKED", { expectations: [exp("A")], results: [] }, "BLOCKED"],
    ["flaky PASS → BLOCKED", { expectations: [exp("A")], results: [res("A", "PASS", { flaky: true })] }, "BLOCKED"],
    ["NO_REFERENCE → PENDING", { expectations: [exp("A")], results: [res("A", "NO_REFERENCE")] }, "PENDING"],
    ["REVIEW_REQUIRED → PENDING", { expectations: [exp("A")], results: [res("A", "REVIEW_REQUIRED")] }, "PENDING"],
    [
      "유효한 예외 → CONDITIONAL",
      { expectations: [exp("A")], results: [res("A", "FAIL")], waivers: [waiver("A", "2027-01-01T00:00:00Z")] },
      "CONDITIONAL",
    ],
    [
      "만료된 예외 → 원래 상태(BLOCKED)",
      { expectations: [exp("A")], results: [res("A", "FAIL")], waivers: [waiver("A", "2026-12-01T00:00:00Z")] },
      "BLOCKED",
    ],
    [
      "ERROR에는 예외 적용 불가",
      { expectations: [exp("A")], results: [res("A", "ERROR")], waivers: [waiver("A", "2027-01-01T00:00:00Z")] },
      "BLOCKED",
    ],
    ["필수 항목 없음 → BLOCKED", { expectations: [exp("A", "warning")], results: [res("A", "PASS")] }, "BLOCKED"],
    [
      "경고 FAIL은 판정에 영향 없음",
      { expectations: [exp("A"), exp("B", "warning")], results: [res("A", "PASS"), res("B", "FAIL")] },
      "APPROVED",
    ],
    [
      "입력 무결성 위반 → BLOCKED",
      { expectations: [exp("A")], results: [res("A", "PASS")], integrityViolations: ["계약 미승인"] },
      "BLOCKED",
    ],
    [
      "예상에 없는 결과 → BLOCKED",
      { expectations: [exp("A")], results: [res("A", "PASS"), res("X", "PASS")] },
      "BLOCKED",
    ],
    [
      "사유 없는 NOT_APPLICABLE → NOT_RUN → BLOCKED",
      { expectations: [exp("A")], results: [res("A", "NOT_APPLICABLE")] },
      "BLOCKED",
    ],
    [
      "사유 있는 NOT_APPLICABLE → APPROVED",
      { expectations: [exp("A")], results: [res("A", "NOT_APPLICABLE", { notApplicableReason: "승인된 제외" })] },
      "APPROVED",
    ],
    [
      "BLOCKED가 PENDING을 이김",
      { expectations: [exp("A"), exp("B")], results: [res("A", "NO_REFERENCE"), res("B", "FAIL")] },
      "BLOCKED",
    ],
  ];
  it.each(cases)("%s", (_, p, overall) => {
    expect(judge(input(p)).overall).toBe(overall);
  });

  it("해당하는 모든 사유를 보고", () => {
    const v = judge(
      input({ expectations: [exp("A"), exp("B")], results: [res("A", "NO_REFERENCE"), res("B", "FAIL")] }),
    );
    expect(v.reasons.map((r) => r.code).sort()).toEqual(["FAIL", "NO_REFERENCE"]);
  });
});

describe("judge — 기존 부채 (§2.2)", () => {
  const base = { revision: "base", entries: [{ fingerprint: "fp1", metric: 4 }, { fingerprint: "gone" }] };
  it("같은 지문 FAIL은 debt — 차단하지 않고 보고", () => {
    const v = judge(
      input({
        expectations: [exp("A")],
        results: [res("A", "FAIL", { fingerprint: "fp1", metric: 4 })],
        debtBaseline: base,
      }),
    );
    expect(v.overall).toBe("APPROVED");
    expect(v.debts).toHaveLength(1);
    expect(v.resolvedDebts.map((e) => e.fingerprint)).toEqual(["gone"]);
  });
  it("연속값이 기준 시점보다 나빠지면 신규 위반", () => {
    const v = judge(
      input({
        expectations: [exp("A")],
        results: [res("A", "FAIL", { fingerprint: "fp1", metric: 6 })],
        debtBaseline: base,
      }),
    );
    expect(v.overall).toBe("BLOCKED");
    expect(v.debts).toHaveLength(0);
  });
});

describe("judge — 결정성 (§4)", () => {
  it("같은 입력 → 같은 판정", () => {
    const i = input({ expectations: [exp("A"), exp("B")], results: [res("A", "FAIL"), res("B", "PASS")] });
    expect(JSON.stringify(judge(i))).toBe(JSON.stringify(judge(structuredClone(i))));
  });

  it("입력 순서를 뒤집어도 판정 전체가 같음", () => {
    const i = input({
      expectations: [exp("A"), exp("B"), exp("C")],
      results: [res("A", "FAIL"), res("B", "NO_REFERENCE"), res("C", "PASS"), res("X", "PASS")],
      waivers: [waiver("B", "2027-01-01T00:00:00Z"), waiver("B", "2027-02-01T00:00:00Z")],
      integrityViolations: ["v2", "v1"],
    });
    const r = {
      ...i,
      expectations: [...i.expectations].reverse(),
      results: [...i.results].reverse(),
      waivers: [...i.waivers].reverse(),
      integrityViolations: [...i.integrityViolations].reverse(),
    };
    expect(judge(r)).toEqual(judge(i));
    expect(judge(i).results.find((x) => x.ruleId === "B")?.waiver?.expiresAt).toBe("2027-02-01T00:00:00Z");
  });

  it("같은 검사의 결과가 여럿이면 순서와 무관하게 ERROR + BLOCKED", () => {
    for (const results of [
      [res("A", "FAIL"), res("A", "PASS")],
      [res("A", "PASS"), res("A", "FAIL")],
    ]) {
      const v = judge(input({ expectations: [exp("A")], results }));
      expect(v.results[0]?.status).toBe("ERROR");
      expect(v.reasons.map((x) => x.code)).toContain("DUPLICATE_RESULT");
    }
  });
});

describe("judge — 예외 · 부채 보정", () => {
  it("만료 시각 표기가 달라도 실제로 가장 늦은 예외를 고름", () => {
    const v = judge(
      input({
        expectations: [exp("A")],
        results: [res("A", "FAIL")],
        waivers: [waiver("A", "2027-01-01T08:00:00+09:00"), waiver("A", "2027-01-01T00:00:00Z")],
      }),
    );
    expect(v.results[0]?.waiver?.expiresAt).toBe("2027-01-01T00:00:00Z");
  });

  it("오류 · 미실행 검사가 있으면 해결된 부채로 보고하지 않음", () => {
    const base = { revision: "base", entries: [{ fingerprint: "fp" }] };
    const err = judge(input({ expectations: [exp("A")], results: [res("A", "ERROR")], debtBaseline: base }));
    expect(err.resolvedDebts).toEqual([]);
    const ok = judge(input({ expectations: [exp("A")], results: [res("A", "PASS")], debtBaseline: base }));
    expect(ok.resolvedDebts.map((d) => d.fingerprint)).toEqual(["fp"]);
  });
});

describe("judge — 예외 경계", () => {
  it("흔들린 결과에는 유효한 예외도 적용 안 됨", () => {
    const v = judge(
      input({
        expectations: [exp("A")],
        results: [res("A", "FAIL", { flaky: true })],
        waivers: [waiver("A", "2027-01-01T00:00:00Z")],
      }),
    );
    expect(v.results[0]?.status).toBe("FAIL");
    expect(v.overall).toBe("BLOCKED");
  });

  it("NO_REFERENCE · REVIEW_REQUIRED에도 예외 적용 → CONDITIONAL", () => {
    for (const st of ["NO_REFERENCE", "REVIEW_REQUIRED"] as const) {
      const v = judge(
        input({ expectations: [exp("A")], results: [res("A", st)], waivers: [waiver("A", "2027-01-01T00:00:00Z")] }),
      );
      expect(v.results[0]?.status).toBe("WAIVED");
      expect(v.overall).toBe("CONDITIONAL");
    }
  });

  it("예상에 없는 결과의 지문은 해결된 부채로 보고하지 않음", () => {
    const v = judge(
      input({
        expectations: [exp("A")],
        results: [res("A", "PASS"), res("X", "FAIL", { fingerprint: "fp" })],
        debtBaseline: { revision: "base", entries: [{ fingerprint: "fp" }] },
      }),
    );
    expect(v.resolvedDebts).toEqual([]);
  });
});
