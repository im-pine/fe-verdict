import { createHash } from "node:crypto";
import canonicalize from "canonicalize";
import type { DesignSnapshot } from "@fe-verdict/schema";

/** 어댑터: 원천 하나를 디자인 스냅샷으로 바꾼다 */
export interface DesignAdapter {
  id: string;
  load(path: string): Promise<DesignSnapshot>;
}

export const sha256 = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex");

/** RFC 8785 정규화 JSON의 SHA-256 — 같은 내용이면 같은 값 */
export function contentHash(value: unknown): string {
  const text = canonicalize(value);
  if (text === undefined) throw new Error("정규화할 수 없는 값");
  return sha256(text);
}

const hex2 = (n: number) =>
  Math.round(Math.min(255, Math.max(0, n)))
    .toString(16)
    .padStart(2, "0");

/** 0~255 RGB(+ 0~1 알파) → #rrggbb / #rrggbbaa (sRGB 8비트) */
export function toHex(r: number, g: number, b: number, a = 1): string {
  const base = `#${hex2(r)}${hex2(g)}${hex2(b)}`;
  return a >= 1 ? base : base + hex2(a * 255);
}

const WEIGHTS: [RegExp, number][] = [
  [/thin|hairline/i, 100],
  [/extra\s*light|ultra\s*light/i, 200],
  [/light/i, 300],
  [/medium/i, 500],
  [/semi\s*bold|demi\s*bold/i, 600],
  [/extra\s*bold|ultra\s*bold/i, 800],
  [/black|heavy/i, 900],
  [/bold/i, 700],
];

/** 글꼴 스타일 이름 → 수치 굵기 (모르면 400) */
export function weightFromStyle(style: string): number {
  for (const [re, w] of WEIGHTS) if (re.test(style)) return w;
  return 400;
}

/** PostScript 이름(`NotoSansKR-Bold`) → 글꼴 이름 · 굵기 */
export function parsePostScriptName(name: string): { family: string; weight: number } {
  const [fam = name, style = "Regular"] = name.split("-");
  const family = fam.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");
  return { family, weight: weightFromStyle(style) };
}
