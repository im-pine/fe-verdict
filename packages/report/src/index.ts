// 사람용 HTML 보고 — 결과 파일(results.json)만으로 만든다. 판정 문구는 규칙이 정한 문장 그대로.
import type { JudgedResult, Overall, Verdict } from "@fe-verdict/schema";

export interface ReportInput {
  runId: string;
  startedAt: string;
  contract: { path: string; contentHash: string };
  design?: { fileName: string; adapter: string; contentHash: string };
  env: object;
  engineErrors: { stage: string; message: string }[];
  screenshots: { route: string; width: number; file: string; sha256: string }[];
  levels: { ruleId: string; unit: string; source: string; relaxed: boolean; level: string | null }[];
  verdict: Verdict;
}

const esc = (s: unknown) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );
const json = (v: unknown) => (v === undefined ? "" : esc(JSON.stringify(v)));

const COLOR: Record<Overall, string> = {
  BLOCKED: "#c92a2a",
  PENDING: "#e67700",
  CONDITIONAL: "#1971c2",
  APPROVED: "#2b8a3e",
};
const MEANING: Record<Overall, string> = {
  BLOCKED: "실패 — 필수 항목 위반 · 오류 · 미실행 또는 입력 무결성 위반",
  PENDING: "성공 아님 — 기준 없음 · 사람 검토 대기",
  CONDITIONAL: "성공 아님 — 예외 확인 필요",
  APPROVED: "성공 — 필수 검사를 완료하고 충족",
};

function rows(results: JudgedResult[]): string {
  return results
    .map(
      (
        r,
      ) => `<tr class="s-${r.status}"><td>${esc(r.status)}${r.related?.length ? ' <span class="tag">연쇄</span>' : ""}</td>
<td><code>${esc(r.ruleId)}</code></td><td class="unit">${esc(r.unit)}</td><td>${esc(r.message ?? "")}</td>
<td class="v">${json(r.expected)}</td><td class="v">${json(r.actual)}</td></tr>`,
    )
    .join("\n");
}

const table = (results: JudgedResult[]) =>
  results.length
    ? `<table><thead><tr><th>상태</th><th>규칙</th><th>대상</th><th>내용</th><th>기대</th><th>실측</th></tr></thead><tbody>${rows(results)}</tbody></table>`
    : "<p>없음</p>";

export function renderReport(r: ReportInput): string {
  const v = r.verdict;
  const required = v.results.filter((x) => x.level === "required");
  const count = (rs: JudgedResult[]) =>
    Object.entries(rs.reduce<Record<string, number>>((a, x) => ((a[x.status] = (a[x.status] ?? 0) + 1), a), {}))
      .map(([k, n]) => `${k} ${n}`)
      .join(" · ");
  const problems = required.filter((x) => x.status !== "PASS" && x.status !== "NOT_APPLICABLE");
  const roots = problems.filter((x) => !x.related?.length);
  const cascades = problems.filter((x) => x.related?.length);
  const relaxed = r.levels.filter((l) => l.relaxed);
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>fe-verdict ${esc(r.runId)}</title>
<style>
body{font:14px/1.5 system-ui,"Apple SD Gothic Neo",sans-serif;margin:24px;color:#1d2330;max-width:1280px}
h1{margin:0 0 4px}h2{border-bottom:2px solid #1d2330;padding-bottom:2px;margin-top:28px}
.verdict{display:inline-block;padding:6px 14px;border-radius:6px;color:#fff;font-weight:700;font-size:20px}
table{border-collapse:collapse;width:100%;font-size:12.5px}th,td{border-bottom:1px solid #e3e6ec;padding:4px 6px;text-align:left;vertical-align:top}
th{background:#f4f6fa}td code{white-space:nowrap}.unit{max-width:260px;word-break:break-all}.v{font-family:ui-monospace,monospace;font-size:11.5px;max-width:240px;word-break:break-all}
.s-FAIL td:first-child,.s-ERROR td:first-child,.s-NOT_RUN td:first-child{color:#c92a2a;font-weight:700}
.s-NO_REFERENCE td:first-child,.s-REVIEW_REQUIRED td:first-child{color:#e67700;font-weight:700}
.tag{background:#e9ecef;border-radius:3px;padding:0 4px;font-size:11px;color:#495057}
dl{display:grid;grid-template-columns:max-content 1fr;gap:2px 12px}dt{color:#5c6370}
img{max-width:100%;border:1px solid #e3e6ec}
</style></head><body>
<h1>fe-verdict 검증 결과</h1>
<p><span class="verdict" style="background:${COLOR[v.overall]}">${esc(v.overall)}</span> ${esc(MEANING[v.overall])}</p>
<dl><dt>실행</dt><dd>${esc(r.runId)} · ${esc(r.startedAt)}</dd>
<dt>계약</dt><dd>${esc(r.contract.path)} <code>${esc(r.contract.contentHash.slice(0, 16))}</code></dd>
${r.design ? `<dt>디자인 원천</dt><dd>${esc(r.design.fileName)} (${esc(r.design.adapter)}) <code>${esc(r.design.contentHash.slice(0, 16))}</code></dd>` : ""}
<dt>필수 항목</dt><dd>${required.length}개 — ${esc(count(required))}</dd>
<dt>경고 항목</dt><dd>${v.warnings.length}개 — ${esc(count(v.warnings))}</dd></dl>

<h2>판정 사유</h2>
<ul>${v.reasons.map((x) => `<li><b>${esc(x.overall)}</b> ${esc(x.message)}${x.keys ? ` — ${x.keys.length}건` : ""}</li>`).join("")}</ul>
${r.engineErrors.length ? `<h2>실행 단계 오류</h2><ul>${r.engineErrors.map((e) => `<li><b>${esc(e.stage)}</b> ${esc(e.message)}</li>`).join("")}</ul>` : ""}
${relaxed.length ? `<h2>기준 완화</h2><p>계약이 기본보다 낮춘 항목 ${relaxed.length}개 (${esc([...new Set(relaxed.map((l) => l.source))].join(", "))})</p>` : ""}

<h2>필수 항목 문제 — 원인 (${roots.length})</h2>${table(roots)}
<h2>필수 항목 문제 — 연쇄 (${cascades.length})</h2>
<p>앞 요소 기준 상대 위치는 맞고 절대 위치만 벗어난 결과. 상태는 FAIL 그대로이며 원인 결과를 고치면 함께 풀리는지 확인한다.</p>${table(cascades)}
<h2>경고 (${v.warnings.filter((x) => x.status !== "PASS").length})</h2>${table(v.warnings.filter((x) => x.status !== "PASS"))}
<h2>화면 캡처</h2>${r.screenshots.map((s) => `<p>${esc(s.route)} @${s.width} <code>${esc(s.sha256.slice(0, 16))}</code></p><img src="${esc(s.file)}" alt="${esc(s.route)}">`).join("")}
<h2>실행 환경</h2><dl>${Object.entries(r.env)
    .map(([k, x]) => `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`)
    .join("")}</dl>
</body></html>`;
}
