import type {
  CheckKey,
  DebtBaseline,
  Expectation,
  JudgedResult,
  Overall,
  Reason,
  Result,
  Verdict,
  Waiver,
} from "@fe-verdict/schema";

export interface JudgeInput {
  expectations: Expectation[];
  results: Result[];
  waivers: Waiver[];
  debtBaseline: DebtBaseline;
  /** 판정 시각 (ISO 8601). 예외 만료 계산에만 씀 */
  now: string;
  /** 입력 무결성 위반 (계약 미승인 · 기준 미승인 변경 등) — orchestrator가 확인해 넘김 */
  integrityViolations: string[];
}

const keyOf = (k: CheckKey) => `${k.ruleId}\u0000${k.unit}`;
const WAIVABLE = new Set(["FAIL", "NO_REFERENCE", "REVIEW_REQUIRED"]);
const ORDER: Overall[] = ["BLOCKED", "PENDING", "CONDITIONAL", "APPROVED"];

/** 판정 함수 — 순수 함수. 같은 입력이면 같은 판정 (verdict-and-data §3 · §4) */
export function judge(input: JudgeInput): Verdict {
  const reasons: Reason[] = [];
  const byKey = new Map<string, Result>();
  for (const r of input.results) byKey.set(keyOf(r), r);
  const debtByFp = new Map(input.debtBaseline.entries.map((e) => [e.fingerprint, e]));
  const seenDebt = new Set<string>();

  const judged: JudgedResult[] = input.expectations.map((exp) => {
    const raw = byKey.get(keyOf(exp)) ?? {
      ruleId: exp.ruleId,
      unit: exp.unit,
      status: "NOT_RUN" as const,
      message: "예상 검사에 결과가 없음",
    };
    let status = raw.status;
    // 사유 · 승인 기록 없는 NOT_APPLICABLE은 NOT_RUN으로 취급
    if (status === "NOT_APPLICABLE" && !raw.notApplicableReason) status = "NOT_RUN";

    let debt = false;
    if (status === "FAIL" && raw.fingerprint) {
      const entry = debtByFp.get(raw.fingerprint);
      if (entry) {
        seenDebt.add(entry.fingerprint);
        const worse = entry.metric !== undefined && raw.metric !== undefined && raw.metric > entry.metric;
        debt = !worse;
      }
    }

    let waiver: Waiver | undefined;
    if (!debt && WAIVABLE.has(status) && !raw.flaky) {
      waiver = input.waivers.find(
        (w) => w.ruleId === exp.ruleId && w.unit === exp.unit && Date.parse(w.expiresAt) > Date.parse(input.now),
      );
    }

    const out: JudgedResult = { ...raw, level: exp.level, originalStatus: raw.status, status, debt };
    if (waiver) {
      out.status = "WAIVED";
      out.waiver = waiver;
    }
    return out;
  });

  const expected = new Set(input.expectations.map(keyOf));
  const unexpected = input.results.filter((r) => !expected.has(keyOf(r)));
  for (const r of unexpected) {
    reasons.push({
      overall: "BLOCKED",
      code: "UNEXPECTED_RESULT",
      message: "예상 목록에 없는 결과 (신뢰된 실행이 만들지 않은 결과로 취급)",
      keys: [{ ruleId: r.ruleId, unit: r.unit }],
    });
  }

  for (const v of input.integrityViolations) reasons.push({ overall: "BLOCKED", code: "INTEGRITY", message: v });
  const required = judged.filter((r) => r.level === "required");
  if (required.length === 0)
    reasons.push({ overall: "BLOCKED", code: "NO_REQUIRED", message: "필수 항목이 하나도 없는 계약" });

  const pick = (pred: (r: JudgedResult) => boolean) =>
    required.filter(pred).map((r) => ({ ruleId: r.ruleId, unit: r.unit }));
  const add = (overall: Overall, code: string, message: string, keys: CheckKey[]) => {
    if (keys.length) reasons.push({ overall, code, message, keys });
  };
  add(
    "BLOCKED",
    "FAIL",
    "필수 항목 실패",
    pick((r) => r.status === "FAIL" && !r.debt),
  );
  add(
    "BLOCKED",
    "ERROR",
    "필수 항목 실행 오류",
    pick((r) => r.status === "ERROR"),
  );
  add(
    "BLOCKED",
    "NOT_RUN",
    "필수 항목 미실행",
    pick((r) => r.status === "NOT_RUN"),
  );
  add(
    "BLOCKED",
    "FLAKY",
    "필수 항목이 재시도에서만 통과",
    pick((r) => r.flaky === true),
  );
  add(
    "PENDING",
    "NO_REFERENCE",
    "비교 기준 없음",
    pick((r) => r.status === "NO_REFERENCE"),
  );
  add(
    "PENDING",
    "REVIEW_REQUIRED",
    "사람 검토 필요",
    pick((r) => r.status === "REVIEW_REQUIRED"),
  );
  add(
    "CONDITIONAL",
    "WAIVED",
    "유효한 예외 적용",
    pick((r) => r.status === "WAIVED"),
  );

  const overall = ORDER.find((o) => reasons.some((r) => r.overall === o)) ?? "APPROVED";
  return {
    overall,
    reasons,
    results: judged,
    warnings: judged.filter((r) => r.level === "warning"),
    debts: judged.filter((r) => r.debt),
    resolvedDebts: input.debtBaseline.entries.filter((e) => !seenDebt.has(e.fingerprint)),
    waived: judged.filter((r) => r.status === "WAIVED"),
  };
}
