// S-1: 디자인 기준값(reference.json) ↔ 실제 렌더 대조 — 컨테이너 안에서 실행
import { chromium } from "@playwright/test";
import fs from "node:fs";
const BASE = process.env.BASE ?? "http://localhost:3800", OUT = process.env.OUT ?? "/out";
const ref = JSON.parse(fs.readFileSync("/spike/reference.json", "utf8"));
const TOL = { pos: 2, size: 2, font: 0, lh: 1, ls: 0.05 }; // 명세 기본 허용오차(px)
const hex = (rgb) => { const m = rgb.match(/\d+(\.\d+)?/g); if (!m) return rgb; return "#" + m.slice(0, 3).map((v) => (+v).toString(16).padStart(2, "0")).join(""); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: "ko-KR", timezoneId: "Asia/Seoul", reducedMotion: "reduce" });
const page = await ctx.newPage();
await page.goto(BASE + "/products", { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: OUT + "/products-1440.png", fullPage: true });

// 승인된 매핑 (실제 도구에서는 계약의 contract.design.mappings — 여기서는 스파이크용 수동 매핑)
const measured = await page.evaluate(() => {
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [b.x + scrollX, b.y + scrollY, b.width, b.height]; };
  const cs = (el) => { if (!el) return null; const s = getComputedStyle(el); return { size: s.fontSize, weight: s.fontWeight, lh: s.lineHeight, ls: s.letterSpacing, color: s.color, family: s.fontFamily.split(",")[0], bg: s.backgroundColor, radius: s.borderTopLeftRadius }; };
  // 글자 상자: 요소 상자가 아니라 텍스트 노드의 줄 상자 (Figma 텍스트 상자와 같은 기준)
  const tr = (el) => { if (!el) return null; const rg = document.createRange(); rg.selectNodeContents(el); const g = rg.getBoundingClientRect(), e = el.getBoundingClientRect(); return [g.x + scrollX, e.y + scrollY, g.width, e.height]; }; // x · 폭 = 글자, y · 높이 = 줄 상자
  const h1 = [...document.querySelectorAll("h1")].find((e) => e.textContent.trim() === "All Products");
  const head = h1?.closest("header");
  const desc = head?.querySelector("p");
  const cards = [...document.querySelectorAll("main ul li > a, ul.grid li > a")];
  const count = [...document.querySelectorAll("span")].find((e) => /^총 \d+개$/.test(e.textContent.trim()));
  const chipsRow = count?.closest("div.flex")?.parentElement?.firstElementChild ?? null;
  const chips = chipsRow ? [...chipsRow.querySelectorAll("a, button, span.inline-flex")].filter((e) => e.getBoundingClientRect().height > 30) : [];
  const siteHeader = document.querySelector("body header:not(.bg-section)") ?? document.querySelector("header");
  const footer = document.querySelector("footer");
  return {
    "7:172": { box: r(siteHeader) }, "7:195": { box: r(head), style: cs(head) },
    "7:197": { box: tr(h1), style: cs(h1) }, "7:198": { box: tr(desc), style: cs(desc) },
    "7:200": { box: r(chipsRow) }, "7:201": { box: r(chips[0]), style: cs(chips[0]) }, "7:203": { box: r(chips[1]) },
    "7:212": { box: tr(count), style: cs(count) },
    "7:216": { box: r(cards[0]) }, "7:222": { box: r(cards[1]) }, "7:234": { box: r(cards[3]) }, "7:241": { box: r(cards[4]) }, "7:266": { box: r(cards[8]) },
    "7:290": { box: r(footer) },
    _body: cs(document.body), _cardImg: cs(cards[0]?.querySelector("div")), _counts: { cards: cards.length, chips: chips.length },
  };
});

const rows = [];
const add = (id, name, prop, exp, act, tol, unit = "px") => {
  if (act == null) { rows.push({ id, name, prop, exp, act: null, status: "ERROR(매핑 실패)" }); return; }
  const d = typeof exp === "number" ? +(act - exp).toFixed(2) : null;
  const ok = typeof exp === "number" ? Math.abs(d) <= tol : String(exp).toLowerCase() === String(act).toLowerCase();
  rows.push({ id, name, prop, exp, act, diff: d, status: ok ? "PASS" : "FAIL" });
};
for (const n of ref.nodes) {
  const m = measured[n.id]; const b = m?.box;
  ["x", "y", "w", "h"].forEach((k, i) => add(n.id, n.name, k, n.box[i], b ? +b[i].toFixed(2) : null, i < 2 ? TOL.pos : TOL.size));
  if (n.style) {
    const ts = ref.textStyles[n.style], s = m?.style;
    add(n.id, n.name, "font-size", ts.size, s ? parseFloat(s.size) : null, TOL.font);
    add(n.id, n.name, "font-weight", ts.weight, s ? +s.weight : null, 0, "");
    add(n.id, n.name, "line-height", +(ts.size * ts.lineHeight).toFixed(2), s ? parseFloat(s.lh) : null, TOL.lh);
    // Figma letterSpacing 단위 가정: % (글자 크기 대비) → px
    add(n.id, n.name, "letter-spacing(%가정)", +(ts.size * ts.letterSpacing / 100).toFixed(2), s ? (s.ls === "normal" ? 0 : parseFloat(s.ls)) : null, TOL.ls);
  }
  if (n.color) add(n.id, n.name, "color", ref.tokens[n.color], m?.style ? hex(m.style.color) : null, 0, "");
}
add("body", "Page", "background", ref.tokens["--bg-page"], hex(measured._body.bg), 0, "");
add("7:195", "Page Head", "background", ref.tokens["--bg-section"], measured["7:195"]?.style ? hex(measured["7:195"].style.bg) : null, 0, "");
add("card-img", "Card image", "radius", ref.tokens["--radius-card"], measured._cardImg ? parseFloat(measured._cardImg.radius) : null, 0);
add("7:201", "Chip 1", "radius(pill)", "pill", measured["7:201"]?.style ? (parseFloat(measured["7:201"].style.radius) >= measured["7:201"].box[3] / 2 ? "pill" : measured["7:201"].style.radius) : null, 0, "");

console.log("fonts", JSON.stringify({ h1: measured["7:197"]?.style?.family, body: measured._body.family, loaded: await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family + " " + f.weight).slice(0, 8)) }));
fs.writeFileSync(OUT + "/compare.json", JSON.stringify({ counts: measured._counts, rows }, null, 1));
const fails = rows.filter((r) => r.status !== "PASS");
console.log(`rows ${rows.length}, PASS ${rows.length - fails.length}, FAIL/ERROR ${fails.length}, cards ${measured._counts.cards}, chips ${measured._counts.chips}`);
for (const r of fails) console.log(`${r.status}\t${r.id}\t${r.name}\t${r.prop}\texp ${r.exp}\tact ${r.act}\tdiff ${r.diff ?? "-"}`);
await browser.close();
