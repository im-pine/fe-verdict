import { describe, expect, it } from "vitest";
import { screenshotName } from "./files.js";

describe("screenshotName", () => {
  const v = { width: 1440, height: 900, deviceScaleFactor: 1 };
  it("viewport 전체 · 구두점만 다른 route도 서로 다른 이름", () => {
    const names = [
      screenshotName("/a-b", v),
      screenshotName("/a_b", v),
      screenshotName("/a-b", { ...v, height: 1000 }),
      screenshotName("/a-b", { ...v, deviceScaleFactor: 2 }),
    ];
    expect(new Set(names).size).toBe(4);
  });
  it("같은 화면은 같은 이름", () => {
    expect(screenshotName("/products", v)).toBe(screenshotName("/products", { ...v }));
  });
});
