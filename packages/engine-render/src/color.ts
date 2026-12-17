// 계산된 CSS 색 → #rrggbb(aa). 페이지 안에도 주입되므로 바깥 변수를 참조하지 않는다.
// rgb() · rgba()는 정확히 바꾸고, 그 밖(oklch · oklab · color-mix 결과 등)은 toSrgb(페이지에서는 캔버스)로 바꾼다.
// 바꿀 수 없으면 원문을 그대로 돌려준다 (잘못된 hex를 만들지 않음).
export function cssColorToHex(c: string, toSrgb?: (c: string) => [number, number, number, number] | null): string {
  const s = c.trim().toLowerCase();
  const byte = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  const out = (r: number, g: number, b: number, a: number) =>
    `#${byte(r)}${byte(g)}${byte(b)}${a >= 1 ? "" : byte(a * 255)}`;
  if (s === "transparent") return "#00000000";
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/.exec(s);
  if (m) {
    const a = m[4] === undefined ? 1 : parseFloat(m[4]) / (m[5] ? 100 : 1);
    return out(parseFloat(m[1] ?? "0"), parseFloat(m[2] ?? "0"), parseFloat(m[3] ?? "0"), a);
  }
  const v = toSrgb?.(c);
  return v ? out(v[0], v[1], v[2], v[3]) : c;
}
