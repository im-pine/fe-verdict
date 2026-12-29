import { describe, expect, it } from "vitest";
import { cssColorToHex } from "./color.js";

describe("cssColorToHex", () => {
  it("rgb · rgba (쉼표 · 공백 · 슬래시 · 퍼센트 알파)", () => {
    expect(cssColorToHex("rgb(96, 126, 95)")).toBe("#607e5f");
    expect(cssColorToHex("rgba(0, 0, 0, 0)")).toBe("#00000000");
    expect(cssColorToHex("rgb(0 0 0 / 0.5)")).toBe("#00000080");
    expect(cssColorToHex("rgb(0 0 0 / 50%)")).toBe("#00000080");
    expect(cssColorToHex("transparent")).toBe("#00000000");
  });
  it("다른 색 공간은 변환기로, 변환기 없으면 원문 그대로 (잘못된 hex 금지)", () => {
    expect(cssColorToHex("oklch(0.623 0.214 259.815)")).toBe("oklch(0.623 0.214 259.815)");
    expect(cssColorToHex("oklab(0 0 0 / 0.5)", () => [0, 0, 0, 0.5])).toBe("#00000080");
    expect(cssColorToHex("color(display-p3 1 0 0)", () => null)).toBe("color(display-p3 1 0 0)");
  });
});
