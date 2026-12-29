// 브라우저 안에서 실행되는 측정 함수 — 바깥 변수를 참조하지 않는다 (page.evaluate로 직렬화됨)
import type { Box, ComputedStyleObs, Mapping } from "@fe-verdict/schema";

export interface RawElement {
  node: string;
  matched: number;
  box?: Box;
  style?: ComputedStyleObs;
  /** CDP 조회용 표식 (data 속성 값) */
  tag?: string;
}

export function measureInPage(mappings: Mapping[]): RawElement[] {
  const norm = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();
  const num = (v: string) => (v === "normal" ? 0 : parseFloat(v));
  // 색 변환: index.ts가 주입한 cssColorToHex (color.ts) + 캔버스 sRGB 변환
  const w = window as unknown as {
    __fvColor: (c: string, toSrgb: (c: string) => [number, number, number, number] | null) => string;
  };
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const toSrgb = (c: string): [number, number, number, number] | null => {
    if (!ctx || !CSS.supports("color", c)) return null;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const hex = (c: string) => w.__fvColor(c, toSrgb);
  const doc = (b: DOMRect): Box => ({
    x: Math.round((b.x + window.scrollX) * 100) / 100,
    y: Math.round((b.y + window.scrollY) * 100) / 100,
    width: Math.round(b.width * 100) / 100,
    height: Math.round(b.height * 100) / 100,
  });
  return mappings.map((m, i) => {
    let els = [...document.querySelectorAll(m.selector)];
    if (m.text !== undefined) els = els.filter((e) => norm(e.textContent) === m.text);
    const el = els[m.index ?? 0];
    if (!el) return { node: m.node, matched: els.length };
    const s = getComputedStyle(el);
    const eb = el.getBoundingClientRect();
    let box = doc(eb);
    // 글자 노드: 가로는 글자 상자, 세로는 줄 상자 (S-1)
    if (m.measure === "text") {
      const r = document.createRange();
      r.selectNodeContents(el);
      const g = r.getBoundingClientRect();
      box = { ...box, x: doc(g).x, width: doc(g).width };
    }
    const tag = `fv-${i}`;
    el.setAttribute("data-fv-probe", tag);
    return {
      node: m.node,
      matched: els.length,
      box,
      tag,
      style: {
        fontFamily: (s.fontFamily.split(",")[0] ?? "").replace(/["']/g, "").trim(),
        fontWeight: parseFloat(s.fontWeight),
        fontSize: parseFloat(s.fontSize),
        ...(s.lineHeight === "normal" ? {} : { lineHeight: parseFloat(s.lineHeight) }),
        letterSpacing: num(s.letterSpacing),
        color: hex(s.color),
        backgroundColor: hex(s.backgroundColor),
        radius: [
          num(s.borderTopLeftRadius),
          num(s.borderTopRightRadius),
          num(s.borderBottomRightRadius),
          num(s.borderBottomLeftRadius),
        ],
      },
    };
  });
}
