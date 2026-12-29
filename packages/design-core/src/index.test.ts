import { describe, expect, it } from "vitest";
import { contentHash, parsePostScriptName, toHex, weightFromStyle } from "./index.js";

describe("design-core 정규화", () => {
  it("색: 소수 · 범위 밖 값도 8비트로", () => {
    expect(toHex(76.9998, 49.0008, 32.99955)).toBe("#4d3121");
    expect(toHex(300, -1, 0, 0.5)).toBe("#ff000080");
  });
  it("PostScript 이름 → 글꼴 · 굵기", () => {
    expect(parsePostScriptName("NotoSansKR-Bold")).toEqual({ family: "Noto Sans KR", weight: 700 });
    expect(parsePostScriptName("NotoSansKR-Medium")).toEqual({ family: "Noto Sans KR", weight: 500 });
    expect(parsePostScriptName("Pretendard-SemiBold")).toEqual({ family: "Pretendard", weight: 600 });
    expect(weightFromStyle("ExtraBold")).toBe(800);
    expect(weightFromStyle("Regular")).toBe(400);
  });
  it("내용 해시는 키 순서와 무관", () => {
    expect(contentHash({ a: 1, b: [2, 3] })).toBe(contentHash({ b: [2, 3], a: 1 }));
    expect(contentHash({ a: 1 })).not.toBe(contentHash({ a: 2 }));
  });
});
