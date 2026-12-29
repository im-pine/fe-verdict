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
  // 입력 순서와 무관하게: 키 순서로 정렬하고, 같은 검사의 결과가 여럿이면 어느 것도 고르지 않는다
  const byKeyOrder = (a: CheckKey, b: CheckKey) => (keyOf(a) < keyOf(b) ? -1 : keyOf(a) > keyOf(b) ? 1 : 0);
  const count = new Map<string, number>();
  for (const r of input.results) count.set(keyOf(r), (count.get(keyOf(r)) ?? 0) + 1);
  const byKey = new Map<string, Result>();
  for (const r of input.results) {
    const n = count.get(keyOf(r)) ?? 0;
    byKey.set(
      keyOf(r),
      n > 1 ? { ruleId: r.ruleId, unit: r.unit, status: "ERROR", message: `같은 검사의 결과가 ${n}개 (중복)` } : r,
    );
  }
  const debtByFp = new Map(input.debtBaseline.entries.map((e) => [e.fingerprint, e]));
  const seenDebt = new Set<string>();

  const judged: JudgedResult[] = [...input.expectations].sort(byKeyOrder).map((exp) => {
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
      // 유효한 예외가 여럿이면 가장 늦게 만료되는 것 (입력 순서 무관)
      waiver = input.waivers
        .filter(
          (w) => w.ruleId === exp.ruleId && w.unit === exp.unit && Date.parse(w.expiresAt) > Date.parse(input.now),
        )
        .sort((a, b) => {
          const d = Date.parse(b.expiresAt) - Date.parse(a.expiresAt);
          if (d) return d;
          const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
          return x < y ? -1 : x > y ? 1 : 0;
        })[0];
    }

    const out: JudgedResult = { ...raw, level: exp.level, originalStatus: raw.status, status, debt };
    if (waiver) {
      out.status = "WAIVED";
      out.waiver = waiver;
    }
    return out;
  });

  const expected = new Set(input.expectations.map(keyOf));
  const unexpected = input.results.filter((r) => !expected.has(keyOf(r))).sort(byKeyOrder);
  for (const r of unexpected) {
    // 부채 지문은 "본 것"으로 쳐서, 해결된 부채로 잘못 보고하지 않는다
    if (r.fingerprint && debtByFp.has(r.fingerprint)) seenDebt.add(r.fingerprint);
    reasons.push({
      overall: "BLOCKED",
      code: "UNEXPECTED_RESULT",
      message: "예상 목록에 없는 결과 (신뢰된 실행이 만들지 않은 결과로 취급)",
      keys: [{ ruleId: r.ruleId, unit: r.unit }],
    });
  }

  const duplicated = [...count].filter(([, n]) => n > 1).map(([k]) => k);
  if (duplicated.length)
    reasons.push({
      overall: "BLOCKED",
      code: "DUPLICATE_RESULT",
      message: `같은 검사의 결과가 여러 개인 항목 ${duplicated.length}개 (신뢰된 실행은 검사마다 결과 하나)`,
    });
  for (const v of [...input.integrityViolations].sort())
    reasons.push({ overall: "BLOCKED", code: "INTEGRITY", message: v });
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
    // 실행이 완전할 때만 "해결": 오류 · 미실행 검사가 있으면 지문이 안 보여도 해결로 치지 않음 (verdict-and-data §2.2)
    resolvedDebts: judged.some((r) => r.status === "ERROR" || r.status === "NOT_RUN")
      ? []
      : input.debtBaseline.entries.filter((e) => !seenDebt.has(e.fingerprint)),
    waived: judged.filter((r) => r.status === "WAIVED"),
  };
}
