import { describe, expect, it } from "vitest";
import { writePsdBuffer } from "ag-psd";
import { productsDesign } from "../../../fixtures/figmamcp/make-psd.ts";
import { psdToSnapshot } from "./index.js";

const snap = (variant: "design" | "impl") =>
  psdToSnapshot(writePsdBuffer(productsDesign(variant), { invalidateTextLayers: true }), `products-${variant}.psd`);

describe("adapter-psd", () => {
  const s = snap("design");
  const frame = s.frames[0] ?? expect.unreachable("프레임 없음");
  const node = (id: string) => frame.nodes.find((n) => n.id === id);

  it("문서 = 프레임 하나, 정보 수준 L2 표시", () => {
    expect(s.frames).toHaveLength(1);
    expect(frame.width).toBe(1440);
    expect(s.capabilities.geometry).toBe("full");
    expect(s.capabilities.tokenNames).toBe("none");
  });

  it("레이어 경로가 노드 ID, 같은 부모 안 이름은 유일", () => {
    expect(node("Grid/Row 2/Card 1/Frame")).toBeDefined();
    expect(new Set(frame.nodes.map((n) => n.id)).size).toBe(frame.nodes.length);
  });

  it("도형은 벡터 상자의 소수 좌표를 유지", () => {
    expect(node("Grid/Row 1/Card 2/Frame")?.box).toEqual({ x: 406.5, y: 371, width: 300.5, height: 404.5 });
    expect(node("Grid/Row 1/Card 1/Image")?.radius).toEqual([12, 12, 12, 12]);
    expect(node("Grid/Row 1/Card 1/Image")?.fill).toBe("#ece1d1");
  });

  it("글자: 글꼴 · 굵기 · 크기 · 행간 · 자간(px) · 색", () => {
    const t = node("Page Head/Title");
    expect(t?.kind).toBe("text");
    expect(t?.box).toEqual({ x: 80, y: 118, width: 226, height: 50 });
    expect(t?.text).toMatchObject({
      content: "All Products",
      family: "Noto Sans KR",
      weight: 700,
      size: 40,
      lineHeight: 50,
      letterSpacing: -1,
      color: "#4d3121",
    });
  });

  it("같은 PSD → 같은 원본 해시, 다른 판 → 다른 해시", () => {
    expect(snap("design").source.contentHash).toBe(s.source.contentHash);
    expect(snap("impl").source.contentHash).not.toBe(s.source.contentHash);
  });
});

describe("그룹 상자", () => {
  it("PSD 그룹은 자식 상자의 합집합", () => {
    const s = psdToSnapshot(writePsdBuffer(productsDesign("design")), "d.psd");
    const chips = s.frames[0]?.nodes.find((n) => n.id === "Filter Bar/Chips");
    expect(chips?.box).toEqual({ x: 80, y: 288, width: 451, height: 43 });
  });
});
