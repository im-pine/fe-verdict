// 스타일 하드코딩 규칙 (R-STY-01~05 중 유틸리티 임의값 · 프로젝트 밖 테마 값)
import type { Result, StyleFinding, StyleGroup, StyleObservation } from "@fe-verdict/schema";

/** 속성군 → 규칙 (style.md: 색 01 · 간격 · 크기 02 · 글자 03 · 장식 04 · 그 밖 리터럴 05) */
export const STY_RULE_OF: Record<StyleGroup, string> = {
  color: "R-STY-01-01",
  spacing: "R-STY-02-01",
  layout_size: "R-STY-02-01",
  typography: "R-STY-03-01",
  decoration: "R-STY-04-01",
  other: "R-STY-05-01",
};
export const STY_GROUPS = Object.keys(STY_RULE_OF) as StyleGroup[];
/** 스타일 검사 자체가 실패했을 때의 결과 단위 */
export const STYLE_RUN_UNIT = "src:*";

/** 결과 단위: 파일 × 속성군 (속성군 수준을 따로 적용하려고) */
export const styleUnit = (file: string, group: StyleGroup) => `src:${file}|${group}`;

export function styleChecks(files: string[]): { ruleId: string; unit: string; group: StyleGroup }[] {
  return files.flatMap((f) => STY_GROUPS.map((g) => ({ ruleId: STY_RULE_OF[g], unit: styleUnit(f, g), group: g })));
}

const where = (f: StyleFinding) =>
  `${f.file}:${f.line}:${f.column} ${f.candidate}${f.tokenSuggestions.length ? ` → ${f.tokenSuggestions.join(" | ")}` : ""}`;

/** 정적 하드코딩 판정 — 파일 × 속성군마다 위반이 없으면 PASS */
export function evaluateStyle(obs: StyleObservation | undefined, engineError: string | undefined): Result[] {
  if (!obs || engineError || obs.error) {
    // 파일 목록을 모르므로 규칙마다 실행 전체 단위로 ERROR
    const message = `스타일 검사 실패: ${engineError ?? obs?.error ?? "관측 결과 없음"}`;
    return [...new Set(Object.values(STY_RULE_OF))].map((ruleId) => ({
      ruleId,
      unit: STYLE_RUN_UNIT,
      status: "ERROR" as const,
      message,
    }));
  }
  const byUnit = new Map<string, StyleFinding[]>();
  for (const f of obs.findings) {
    const u = styleUnit(f.file, f.group);
    byUnit.set(u, [...(byUnit.get(u) ?? []), f]);
  }
  return styleChecks(obs.files).map((c) => {
    const found = byUnit.get(c.unit) ?? [];
    if (!found.length) return { ruleId: c.ruleId, unit: c.unit, status: "PASS" as const };
    return {
      ruleId: c.ruleId,
      unit: c.unit,
      status: "FAIL" as const,
      // 부채 지문: 규칙 + 파일 + 정규화 표기 (행 번호 제외)
      fingerprint: `${c.ruleId}|${c.unit}|${[...new Set(found.map((f) => f.candidate))].sort().join(",")}`,
      actual: found.map((f) => ({
        line: f.line,
        column: f.column,
        candidate: f.candidate,
        raw: f.raw,
        declarations: f.declarations,
        suggestions: f.tokenSuggestions,
      })),
      message: `하드코딩 ${found.length}건: ${found.slice(0, 3).map(where).join("; ")}${found.length > 3 ? " …" : ""}`,
    };
  });
}
