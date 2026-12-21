// 디자인 일치 규칙 (R-DES-06 · 07 · 08 · 09). 관측값과 디자인 스냅샷만으로 상태를 정한다.
import type {
  Box,
  DesignFrame,
  DesignNode,
  ElementObservation,
  Mapping,
  Result,
  ScreenObservation,
  Viewport,
} from "@fe-verdict/schema";

export interface Tolerances {
  /** px */
  position: number;
  size: number;
  spacing: number;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  /** 글자 노드 폭 비율 (제안 — S-1) */
  textWidthRatio: number;
  /** 채널별 최대 차 (0~255) */
  color: number;
  radius: number;
}

export const DEFAULT_TOLERANCES: Tolerances = {
  position: 2,
  size: 2,
  spacing: 2,
  fontSize: 0,
  lineHeight: 1,
  letterSpacing: 0.05,
  textWidthRatio: 0.02,
  color: 0,
  radius: 0.5,
};

export interface DesignScreen {
  route: string;
  viewport: Viewport;
  frame: string;
  mappings: Mapping[];
}

export const DES_RULES = [
  "R-DES-06-01",
  "R-DES-06-02",
  "R-DES-07-01",
  "R-DES-08-01",
  "R-DES-08-02",
  "R-DES-08-03",
  "R-DES-09-01",
  "R-DES-09-02",
] as const;
export type DesRule = (typeof DES_RULES)[number];

export const screenKey = (s: { route: string; viewport: Viewport }) =>
  `screen:${s.route}@${s.viewport.width}x${s.viewport.height}`;

interface Pair {
  a: string;
  b: string;
  axis: "x" | "y";
}

const leaf = (id: string) => (id.split("/").at(-1) ?? id).replace(/\s*\d+$|#\d+$/, "");
const contains = (o: Box, i: Box) =>
  i.x >= o.x - 0.5 &&
  i.y >= o.y - 0.5 &&
  i.x + i.width <= o.x + o.width + 0.5 &&
  i.y + i.height <= o.y + o.height + 0.5;
const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));

/** 매핑된 노드 중 인접 쌍 (같은 부모 또는 같은 이름 계열, 서로 포함하지 않음, 가장 가까운 것) — R-DES-07 */
export function adjacentPairs(nodes: DesignNode[]): Pair[] {
  const pairs: Pair[] = [];
  for (const a of nodes) {
    for (const axis of ["x", "y"] as const) {
      let best: { n: DesignNode; gap: number } | undefined;
      for (const b of nodes) {
        if (a === b || contains(a.box, b.box) || contains(b.box, a.box)) continue;
        if (a.parent !== b.parent) {
          // 부모가 다르면 같은 이름 계열이고, 둘 중 하나만 감싸는 매핑 노드가 없어야 함 (카드 ↔ 카드는 쌍, 카드 속 이미지 ↔ 이미지는 아님)
          if (leaf(a.id) !== leaf(b.id)) continue;
          const split = nodes.some((c) => c !== a && c !== b && contains(c.box, a.box) !== contains(c.box, b.box));
          if (split) continue;
        }
        const A = a.box;
        const B = b.box;
        const gap = axis === "x" ? B.x - (A.x + A.width) : B.y - (A.y + A.height);
        if (gap < -0.5) continue;
        const ov =
          axis === "x"
            ? overlap(A.y, A.y + A.height, B.y, B.y + B.height) / Math.min(A.height, B.height)
            : overlap(A.x, A.x + A.width, B.x, B.x + B.width) / Math.min(A.width, B.width);
        if (!(ov >= 0.5)) continue;
        // 사이에 다른 매핑 노드가 끼어 있으면 인접이 아님
        const between = nodes.some((c) => {
          if (c === a || c === b || contains(c.box, A) || contains(c.box, B)) return false;
          const C = c.box;
          return axis === "x"
            ? C.x >= A.x + A.width - 0.5 &&
                C.x + C.width <= B.x + 0.5 &&
                overlap(A.y, A.y + A.height, C.y, C.y + C.height) > 0
            : C.y >= A.y + A.height - 0.5 &&
                C.y + C.height <= B.y + 0.5 &&
                overlap(A.x, A.x + A.width, C.x, C.x + C.width) > 0;
        });
        if (between) continue;
        if (!best || gap < best.gap - 1e-6 || (Math.abs(gap - best.gap) < 1e-6 && b.id < best.n.id))
          best = { n: b, gap };
      }
      if (best) pairs.push({ a: a.id, b: best.n.id, axis });
    }
  }
  return pairs.sort((p, q) => (p.a + p.b + p.axis < q.a + q.b + q.axis ? -1 : 1));
}

/** 계약만으로 예상 검사 목록을 펼친다 (실행 전) */
export function designChecks(screen: DesignScreen, frame: DesignFrame): { ruleId: DesRule; unit: string }[] {
  const key = screenKey(screen);
  const byId = new Map(frame.nodes.map((n) => [n.id, n]));
  const checks: { ruleId: DesRule; unit: string }[] = [];
  const mapped: DesignNode[] = [];
  for (const m of screen.mappings) {
    const n = byId.get(m.node);
    const unit = `${key}|${m.node}`;
    checks.push({ ruleId: "R-DES-06-01", unit }, { ruleId: "R-DES-06-02", unit });
    if (!n) continue; // 노드 없음은 06-01 · 06-02에서 NO_REFERENCE
    mapped.push(n);
    if (n.text) {
      checks.push({ ruleId: "R-DES-08-01", unit }, { ruleId: "R-DES-08-02", unit }, { ruleId: "R-DES-08-03", unit });
    }
    if (n.text || n.fill) checks.push({ ruleId: "R-DES-09-01", unit });
    if (n.radius) checks.push({ ruleId: "R-DES-09-02", unit });
  }
  for (const p of adjacentPairs(mapped)) checks.push({ ruleId: "R-DES-07-01", unit: `${key}|${p.a}→${p.b}:${p.axis}` });
  return checks;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const rgb = (h: string) => [1, 3, 5, 7].map((i) => (h.length > i ? parseInt(h.slice(i, i + 2), 16) : 255));
const colorDiff = (a: string, b: string) => Math.max(...rgb(a).map((v, i) => Math.abs(v - (rgb(b)[i] ?? 0))));

/** 디자인 규칙 판정 — 순수 함수 */
export function evaluateDesign(
  screen: DesignScreen,
  frame: DesignFrame,
  obs: ScreenObservation | undefined,
  engineError: string | undefined,
  tol: Tolerances,
): Result[] {
  const key = screenKey(screen);
  const checks = designChecks(screen, frame);
  const byId = new Map(frame.nodes.map((n) => [n.id, n]));
  const el = new Map<string, ElementObservation>((obs?.elements ?? []).map((e) => [e.node, e]));
  const failure = engineError ?? obs?.error;
  const results: Result[] = [];

  // 쌍 (연쇄 판단에도 씀): b의 앞 요소 a
  const pairs = adjacentPairs(screen.mappings.flatMap((m) => byId.get(m.node) ?? []));

  for (const c of checks) {
    const base = { ruleId: c.ruleId, unit: c.unit };
    if (failure) {
      results.push({ ...base, status: "ERROR", message: `측정 실패: ${failure}` });
      continue;
    }
    const fp = (prop: string) => `${c.ruleId}|${c.unit}|${prop}`;

    if (c.ruleId === "R-DES-07-01") {
      const [, rest = ""] = c.unit.split("|");
      const [ab = "", axis = "y"] = rest.split(":");
      const [aId = "", bId = ""] = ab.split("→");
      const A = byId.get(aId);
      const B = byId.get(bId);
      const ea = el.get(aId)?.box;
      const eb = el.get(bId)?.box;
      if (!A || !B) {
        results.push({ ...base, status: "NO_REFERENCE", message: "디자인에 쌍의 노드가 없음" });
        continue;
      }
      if (!ea || !eb) {
        results.push({ ...base, status: "ERROR", message: "쌍의 요소를 찾지 못해 간격을 잴 수 없음" });
        continue;
      }
      const gap = (p: Box, q: Box) => (axis === "x" ? q.x - (p.x + p.width) : q.y - (p.y + p.height));
      const exp = r2(gap(A.box, B.box));
      const act = r2(gap(ea, eb));
      const d = r2(act - exp);
      results.push({
        ...base,
        status: Math.abs(d) <= tol.spacing ? "PASS" : "FAIL",
        expected: { gap: exp, axis },
        actual: { gap: act },
        metric: Math.abs(d),
        fingerprint: fp("gap"),
        message: `${axis === "x" ? "가로" : "세로"} 간격 기대 ${exp}px · 실측 ${act}px (차이 ${d})`,
      });
      continue;
    }

    const nodeId = c.unit.slice(key.length + 1);
    const n = byId.get(nodeId);
    if (!n) {
      results.push({ ...base, status: "NO_REFERENCE", message: `디자인에 노드 ${nodeId}가 없음` });
      continue;
    }
    const e = el.get(nodeId);
    if (!e?.box || !e.style) {
      const status = c.ruleId === "R-DES-06-01" ? "FAIL" : "ERROR";
      results.push({ ...base, status, message: `화면에서 매핑 요소를 찾지 못함 (일치 ${e?.matched ?? 0}개)` });
      continue;
    }
    const D = n.box;
    const M = e.box;
    const s = e.style;

    switch (c.ruleId) {
      case "R-DES-06-01": {
        const dx = r2(M.x - D.x);
        const dy = r2(M.y - D.y);
        const ok = Math.abs(dx) <= tol.position && Math.abs(dy) <= tol.position;
        const r: Result = {
          ...base,
          status: ok ? "PASS" : "FAIL",
          expected: { x: D.x, y: D.y },
          actual: { x: M.x, y: M.y },
          metric: Math.max(Math.abs(dx), Math.abs(dy)),
          fingerprint: fp("xy"),
          message: `위치 기대 (${D.x}, ${D.y}) · 실측 (${M.x}, ${M.y}) · 차이 (${dx}, ${dy})`,
        };
        if (!ok) {
          // 앞 요소 기준 상대 위치가 맞으면 연쇄 (상태는 FAIL 유지, 보고만 원인에 묶음 — 제안, S-1)
          const causes = pairs
            .filter((p) => p.b === nodeId)
            .filter((p) => {
              const pa = byId.get(p.a)?.box;
              const ma = el.get(p.a)?.box;
              if (!pa || !ma) return false;
              const rel = p.axis === "x" ? M.x - ma.x - (D.x - pa.x) : M.y - ma.y - (D.y - pa.y);
              return Math.abs(rel) <= tol.position;
            })
            .map((p) => `${key}|${p.a}`);
          if (causes.length) {
            r.related = causes;
            r.message += ` — 연쇄: 앞 요소 ${causes.map((u) => u.split("|")[1]).join(", ")} 기준 상대 위치는 일치`;
          }
        }
        results.push(r);
        break;
      }
      case "R-DES-06-02": {
        const dw = r2(M.width - D.width);
        const dh = r2(M.height - D.height);
        const wOk = n.text ? Math.abs(dw) <= D.width * tol.textWidthRatio : Math.abs(dw) <= tol.size;
        const ok = wOk && Math.abs(dh) <= tol.size;
        results.push({
          ...base,
          status: ok ? "PASS" : "FAIL",
          expected: { width: D.width, height: D.height },
          actual: { width: M.width, height: M.height },
          metric: Math.max(Math.abs(dw), Math.abs(dh)),
          fingerprint: fp("wh"),
          message: `크기 기대 ${D.width}×${D.height} · 실측 ${M.width}×${M.height} · 차이 (${dw}, ${dh})${n.text ? " · 글자 폭은 비율 허용오차" : ""}`,
        });
        break;
      }
      case "R-DES-08-01": {
        const t = n.text;
        if (!t) break;
        const fonts = e.renderedFonts ?? [];
        if (!fonts.length) {
          results.push({
            ...base,
            status: "ERROR",
            message: "실제 렌더 글꼴을 관측하지 못함 (선언값으로 대신하지 않음)",
          });
          break;
        }
        const bad = fonts.filter((f) => !f.toLowerCase().startsWith(t.family.toLowerCase()));
        results.push({
          ...base,
          status: bad.length ? "FAIL" : "PASS",
          expected: { family: t.family },
          actual: { declared: s.fontFamily, rendered: fonts },
          fingerprint: fp("font"),
          message: bad.length
            ? `대체 글꼴로 렌더: ${bad.join(", ")} (기대 ${t.family})`
            : `렌더 글꼴 ${fonts.join(", ")}`,
        });
        break;
      }
      case "R-DES-08-02": {
        const t = n.text;
        if (!t) break;
        const ds = r2(s.fontSize - t.size);
        const ok = Math.abs(ds) <= tol.fontSize && s.fontWeight === t.weight;
        results.push({
          ...base,
          status: ok ? "PASS" : "FAIL",
          expected: { size: t.size, weight: t.weight },
          actual: { size: s.fontSize, weight: s.fontWeight },
          metric: Math.abs(ds),
          fingerprint: fp("size-weight"),
          message: `글자 크기 ${t.size} → ${s.fontSize}px, 굵기 ${t.weight} → ${s.fontWeight}`,
        });
        break;
      }
      case "R-DES-08-03": {
        const t = n.text;
        if (!t) break;
        const lsd = r2(s.letterSpacing - t.letterSpacing);
        const lhd =
          t.lineHeight !== undefined && s.lineHeight !== undefined ? r2(s.lineHeight - t.lineHeight) : undefined;
        const ok = Math.abs(lsd) <= tol.letterSpacing && (lhd === undefined || Math.abs(lhd) <= tol.lineHeight);
        results.push({
          ...base,
          status: ok ? "PASS" : "FAIL",
          expected: { lineHeight: t.lineHeight ?? "자동(비교 안 함)", letterSpacing: r2(t.letterSpacing) },
          actual: { lineHeight: s.lineHeight ?? "normal", letterSpacing: s.letterSpacing },
          metric: Math.max(Math.abs(lsd), Math.abs(lhd ?? 0)),
          fingerprint: fp("lh-ls"),
          message: `행간 ${t.lineHeight ?? "자동"} → ${s.lineHeight ?? "normal"}, 자간 ${r2(t.letterSpacing)} → ${s.letterSpacing}px`,
        });
        break;
      }
      case "R-DES-09-01": {
        const parts: { prop: string; exp: string; act: string }[] = [];
        if (n.text?.color) parts.push({ prop: "color", exp: n.text.color, act: s.color });
        if (n.fill && !n.text) parts.push({ prop: "background", exp: n.fill, act: s.backgroundColor });
        if (!parts.length) {
          results.push({ ...base, status: "NO_REFERENCE", message: "디자인 원천에 색 정보 없음" });
          break;
        }
        const diffs = parts.map((p) => ({ ...p, d: colorDiff(p.exp, p.act) }));
        const ok = diffs.every((p) => p.d <= tol.color);
        results.push({
          ...base,
          status: ok ? "PASS" : "FAIL",
          expected: Object.fromEntries(diffs.map((p) => [p.prop, p.exp])),
          actual: Object.fromEntries(diffs.map((p) => [p.prop, p.act])),
          metric: Math.max(...diffs.map((p) => p.d)),
          fingerprint: fp("color"),
          message: diffs.map((p) => `${p.prop} ${p.exp} → ${p.act}`).join(", "),
        });
        break;
      }
      case "R-DES-09-02": {
        if (!n.radius) break;
        // 알약형: 짧은 변의 절반 이상인 반경은 크기와 무관하게 같은 모양 (999 · 9999px · infinity)
        const shape = (r: number, b: Box) => (r >= Math.min(b.width, b.height) / 2 - 0.5 ? "pill" : r2(r));
        const exp = n.radius.map((r) => shape(r, D));
        const act = s.radius.map((r) => shape(r, M));
        const d = Math.max(
          ...exp.map((v, i) => {
            const w = act[i];
            if (v === "pill" || w === "pill") return v === w ? 0 : Infinity;
            return Math.abs(v - (w ?? 0));
          }),
        );
        results.push({
          ...base,
          status: d <= tol.radius ? "PASS" : "FAIL",
          expected: { radius: exp },
          actual: { radius: act },
          metric: Number.isFinite(d) ? d : 999,
          fingerprint: fp("radius"),
          message: `모서리 반경 ${exp.join("/")} → ${act.join("/")}`,
        });
        break;
      }
    }
  }
  return results;
}
