import { describe, expect, it } from "vitest";
import { resolveLevel } from "./levels.js";

describe("resolveLevel — ESLint식 수준", () => {
  it("설정 없으면 기본", () => {
    expect(resolveLevel("R-DES-06-01", "required", {})).toMatchObject({ level: "required", relaxed: false });
  });
  it("구체적인 패턴이 와일드카드를 이김", () => {
    const cfg = { rules: { "R-DES-*": "warn", "R-DES-06-01": "error" } } as const;
    expect(resolveLevel("R-DES-06-01", "required", cfg).level).toBe("required");
    expect(resolveLevel("R-DES-07-01", "required", cfg)).toMatchObject({ level: "warning", relaxed: true });
  });
  it("off = 끔", () => {
    expect(resolveLevel("R-STY-02-01", "required", { rules: { "R-STY-*": "off" } }).level).toBeNull();
  });
  it("속성군 수준이 규칙을 가로질러 적용 (layout_size → warn)", () => {
    const cfg = { propertyLevels: { layout_size: "warn" } } as const;
    expect(resolveLevel("R-STY-02-01", "required", cfg, "layout_size")).toMatchObject({
      level: "warning",
      source: "style.property_levels.layout_size",
      relaxed: true,
    });
    expect(resolveLevel("R-STY-02-01", "required", cfg, "spacing").level).toBe("required");
  });
});
