// S-3 (캐스케이드 · 덮어쓴 선언) + S-5 (렌더 재현성) 측정 — 컨테이너 안에서 실행
import { chromium } from "@playwright/test";
import crypto from "node:crypto";
import fs from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:3800";
const OUT = process.env.OUT ?? "/out";
const ROUTES = (process.env.ROUTES ?? "/,/products").split(",");
const VIEWPORTS = { desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex").slice(0, 16);

async function stabilize(page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}" });
}

// 논리 속성 → 물리 속성 (ltr · horizontal-tb 가정, 실제로는 요소의 direction · writing-mode로 정함)
const LOGICAL = { "inline-start": "left", "inline-end": "right", "block-start": "top", "block-end": "bottom" };
function physical(prop) {
  for (const [l, ph] of Object.entries(LOGICAL)) {
    if (prop === `inset-${l}`) return ph;
    if (prop.includes(`-${l}`)) return prop.replace(`-${l}`, `-${ph}`);
  }
  return prop;
}

// 캐스케이드: CDP가 준 일치 규칙(캐스케이드 순서) + 인라인으로 속성별 승자 계산
function cascade(m) {
  const entries = []; // {prop, value, important, origin, selector, layer, idx}
  let idx = 0;
  const push = (style, meta) => {
    for (const p of style?.cssProperties ?? []) {
      if (p.disabled || p.parsedOk === false || p.implicit) continue;
      if (!("value" in p) || p.name.startsWith("--")) continue;
      const longs = p.longhandProperties?.length ? p.longhandProperties : [p];
      for (const l of longs) entries.push({ prop: physical(l.name), value: l.value || p.value, important: !!p.important, ...meta, idx: idx++ });
    }
  };
  for (const r of m.matchedCSSRules ?? []) {
    const sel = r.rule.selectorList.selectors.map((s) => s.text).join(", ");
    const layer = (r.rule.layers ?? []).map((l) => l.text).join(".");
    const conditional = (r.rule.media?.length ?? 0) + (r.rule.containerQueries?.length ?? 0) + (r.rule.supports?.length ?? 0) > 0;
    const matched = r.matchingSelectors.map((i) => r.rule.selectorList.selectors[i].text).join(", ");
    push(r.rule.style, { origin: r.rule.origin, selector: matched || sel, layer, conditional, styleSheetId: r.rule.style.styleSheetId, range: r.rule.style.range });
  }
  push(m.attributesStyle, { origin: "attributes", selector: "[attr]" });
  push(m.inlineStyle, { origin: "inline", selector: "style=\"\"" });
  const win = new Map();
  for (const e of entries) {
    const cur = win.get(e.prop);
    if (!cur || (e.important && !cur.important) || (e.important === cur.important && !(cur.important && cur.origin === "inline" && e.origin !== "inline"))) win.set(e.prop, e);
  }
  const losers = entries.filter((e) => win.get(e.prop) !== e);
  return { entries, win, losers };
}

const isUtility = (e) => e.origin === "regular" && /^utilities/.test(e.layer ?? "");
const isInline = (e) => e.origin === "inline";

async function analyzeCascade(page, cdp, label) {
  const t0 = performance.now();
  // 고정 fixture: 같은 속성 유틸리티 2개(겹쳐쓰기) + 인라인 덮어쓰기 요소를 주입
  const fx = await page.evaluate(() => {
    const rules = [];
    for (const ss of document.styleSheets) { try { for (const r of ss.cssRules) collect(r); } catch {} }
    function collect(r) { if (r.cssRules) for (const c of r.cssRules) collect(c); if (r.selectorText && /^\.p[xy]?-\d+$/.test(r.selectorText)) rules.push(r.selectorText.slice(1)); }
    const px = rules.filter((c) => c.startsWith("px-"));
    const a = px[0], b = px[1];
    const host = document.body;
    const e1 = document.createElement("div"); e1.id = "fv-fx-conflict"; e1.className = `${a} ${b}`; e1.textContent = "fx"; host.appendChild(e1);
    const e2 = document.createElement("div"); e2.id = "fv-fx-inline"; e2.className = a; e2.style.paddingLeft = "3px"; e2.textContent = "fx"; host.appendChild(e2);
    return { a, b };
  });
  const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
  const { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: "body *" });
  let checked = 0, agree = 0, compared = 0, dupSame = 0, otherCount = 0, mismatches = [];
  const conflicts = [];
  const fxRes = {};
  const fetched = [];
  for (let i = 0; i < nodeIds.length; i += 50) {
    fetched.push(...await Promise.all(nodeIds.slice(i, i + 50).map(async (nodeId) => {
      try {
        const [m, c, a] = await Promise.all([cdp.send("CSS.getMatchedStylesForNode", { nodeId }), cdp.send("CSS.getComputedStyleForNode", { nodeId }), cdp.send("DOM.getAttributes", { nodeId })]);
        return { m, comp: c.computedStyle, attrs: a.attributes };
      } catch { return null; }
    })));
  }
  const tFetch = performance.now() - t0;
  for (const f of fetched) {
    if (!f) continue;
    const { m, comp, attrs } = f;
    checked++;
    const { win, losers } = cascade(m);
    const compMap = new Map(comp.map((c) => [c.name, c.value]));
    // 검증: 변수 · 계산 · 키워드 없는 승자 값이 계산된 값과 같은지 (단위 정규화 단순 비교)
    for (const [prop, e] of win) {
      const v = e.value.trim();
      if (!/^-?\d*\.?\d+px$|^#[0-9a-f]{6}$/i.test(v)) continue;
      if (e.origin === "attributes") continue;
      const c = compMap.get(prop); if (c == null) continue;
      compared++;
      const norm = (x) => x.toLowerCase().replace(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/, (_, r, g, b) => `rgb(${parseInt(r, 16)}, ${parseInt(g, 16)}, ${parseInt(b, 16)})`);
      if (norm(v) === norm(c)) agree++; else if (mismatches.length < 10) mismatches.push({ prop, winner: v, computed: c, selector: e.selector });
    }
    const id = attrs.indexOf("id") >= 0 ? attrs[attrs.indexOf("id") + 1] : "";
    const cls = attrs.indexOf("class") >= 0 ? attrs[attrs.indexOf("class") + 1] : "";
    for (const l of losers) {
      const w = win.get(l.prop);
      if (!["regular", "inline"].includes(l.origin) || !["regular", "inline"].includes(w.origin)) continue; // 브라우저 기본 스타일 제외
      if (l.selector === w.selector) { dupSame++; continue; } // 같은 선택자끼리(중복 적재 · 기본 스타일 재정의)
      const variant = w.conditional || /\\:|:(hover|focus|active|disabled|checked|has|not|where|is|first|last|nth|aria|data)/.test(w.selector);
      const kind = isInline(w) && (isUtility(l) || l.origin === "regular") ? "inline-over-class"
        : w.important && !l.important && (isUtility(l) || isInline(l)) ? "important-override"
        : isUtility(l) && isUtility(w) ? (variant ? "variant-override(허용 후보)" : "utility-vs-utility")
        : l.origin === "regular" && w.origin === "regular" && !/^utilities/.test(l.layer ?? "") && isUtility(w) ? "utility-over-base(정상)"
        : null;
      if (!kind || kind.includes("정상")) { otherCount++; continue; } // 요소에 쓴 클래스 · 인라인이 진 경우만 본다
      const rec = { kind, prop: l.prop, loser: `${l.selector} { ${l.value} }`, winner: `${w.selector} { ${w.value}${w.important ? " !important" : ""} }`, element: cls.slice(0, 120) };
      if (id?.startsWith("fv-fx")) (fxRes[id] ??= []).push(rec); else conflicts.push(rec);
    }
  }
  const byKind = conflicts.reduce((a, c) => ((a[c.kind] = (a[c.kind] ?? 0) + 1), a), {});
  return { label, elements: checked, cascadeCheck: { compared, agree, mismatches }, dupSame, otherCount, conflicts: { total: conflicts.length, byKind, samples: Object.fromEntries(Object.keys(byKind).map((k) => [k, conflicts.filter((c) => c.kind === k).slice(0, 6)])) }, fixture: { classes: fx, results: fxRes }, ms: Math.round(performance.now() - t0), fetchMs: Math.round(tFetch) };
}

const report = { renders: [], cascade: [] };
for (let run = 1; run <= 2; run++) {
  const browser = await chromium.launch(); // 실행마다 새 브라우저 프로세스
  for (const [vp, opts] of Object.entries(VIEWPORTS)) {
    const ctx = await browser.newContext({ ...opts, locale: "ko-KR", timezoneId: "Asia/Seoul", reducedMotion: "reduce", colorScheme: "light" });
    await ctx.addInitScript(() => { const fixed = new Date("2026-12-16T00:00:00+09:00").getTime(); Date.now = () => fixed; Math.random = () => 0.42; });
    for (const route of ROUTES) {
      const page = await ctx.newPage();
      const t0 = performance.now();
      const resp = await page.goto(BASE + route, { waitUntil: "load" });
      await stabilize(page);
      const png = await page.screenshot({ fullPage: true });
      const fontsUsed = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => `${f.family} ${f.weight}`));
      fs.writeFileSync(`${OUT}/r${run}-${vp}${route.replaceAll("/", "_") || "_"}.png`, png);
      report.renders.push({ run, vp, route, status: resp?.status(), sha: sha(png), bytes: png.length, fonts: [...new Set(fontsUsed)].slice(0, 6), ms: Math.round(performance.now() - t0) });
      await page.close();
      if (run === 1 && vp === "desktop") {
        // 캐스케이드 분석은 측정용 주입 스타일이 없는 새 페이지에서
        const ap = await ctx.newPage();
        await ap.goto(BASE + route, { waitUntil: "load" }); await ap.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {}); await ap.evaluate(() => document.fonts.ready);
        const cdp = await ctx.newCDPSession(ap);
        await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
        report.cascade.push(await analyzeCascade(ap, cdp, `${vp} ${route}`));
        // 속도: 일치 규칙만 조회할 때
        const t = performance.now();
        const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
        const { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: "body *" });
        await Promise.all(nodeIds.map((nodeId) => cdp.send("CSS.getMatchedStylesForNode", { nodeId }).catch(() => null)));
        report.cascade.at(-1).matchedOnlyMs = Math.round(performance.now() - t);
        await ap.close();
      }
    }
    await ctx.close();
  }
  await browser.close();
}
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.renders));
