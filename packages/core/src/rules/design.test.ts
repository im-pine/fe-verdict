import { describe, expect, it } from "vitest";
import type { DesignFrame, DesignNode, ElementObservation, ScreenObservation } from "@fe-verdict/schema";
import { DEFAULT_TOLERANCES, adjacentPairs, designChecks, evaluateDesign, type DesignScreen } from "./design.js";

const node = (id: string, x: number, y: number, w: number, h: number, extra: Partial<DesignNode> = {}): DesignNode => ({
  id,
  name: id.split("/").at(-1) ?? id,
  kind: "shape",
  box: { x, y, width: w, height: h },
  visible: true,
  opacity: 1,
  ...(id.includes("/") ? { parent: id.split("/").slice(0, -1).join("/") } : {}),
  ...extra,
});
const title = node("Head/Title", 80, 118, 226, 50, {
  kind: "text",
  text: {
    content: "T",
    family: "Noto Sans KR",
    weight: 700,
    size: 40,
    lineHeight: 50,
    letterSpacing: -1,
    color: "#4d3121",
    raw: {},
  },
});
const frame: DesignFrame = {
  id: "document",
  name: "d",
  width: 1440,
  height: 2000,
  nodes: [
    title,
    node("Grid/Row 1/Card 1/Frame", 80, 371, 300, 400),
    node("Grid/Row 2/Card 1/Frame", 80, 827, 300, 400), // 행 간격 56
    node("Chips/Chip 1", 80, 288, 57, 41, { fill: "#dce4db", radius: [999, 999, 999, 999] }),
    node("Chips/Chip 2", 149, 288, 81, 41, { fill: "#dce4db" }),
  ],
};
const screen: DesignScreen = {
  route: "/p",
  viewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
  frame: "document",
  mappings: frame.nodes.map((n) => ({ node: n.id, selector: "x" })),
};
const style = {
  fontFamily: "Noto Sans KR",
  fontWeight: 700,
  fontSize: 40,
  lineHeight: 50,
  letterSpacing: -1,
  color: "#4d3121",
  backgroundColor: "#00000000",
  radius: [0, 0, 0, 0] as [number, number, number, number],
};
const el = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  extra: Partial<ElementObservation> = {},
): ElementObservation => ({
  node: id,
  matched: 1,
  box: { x, y, width: w, height: h },
  style,
  renderedFonts: ["Noto Sans KR Thin"],
  ...extra,
});
const obs = (els: ElementObservation[]): ScreenObservation => ({
  route: "/p",
  viewport: screen.viewport,
  elements: els,
});
const exact = obs([
  el("Head/Title", 80, 118, 226, 50),
  el("Grid/Row 1/Card 1/Frame", 80, 371, 300, 400),
  el("Grid/Row 2/Card 1/Frame", 80, 827, 300, 400),
  el("Chips/Chip 1", 80, 288, 57, 41, {
    style: { ...style, backgroundColor: "#dce4db", radius: [3.4e38, 3.4e38, 3.4e38, 3.4e38] },
  }),
  el("Chips/Chip 2", 149, 288, 81, 41, { style: { ...style, backgroundColor: "#dce4db" } }),
]);
const status = (rs: ReturnType<typeof evaluateDesign>, rule: string, unitPart: string) =>
  rs.find((r) => r.ruleId === rule && r.unit.includes(unitPart))?.status;

describe("디자인 규칙", () => {
  it("인접 쌍: 같은 이름 계열 세로 · 같은 부모 가로, 서로 포함하면 제외", () => {
    expect(adjacentPairs(frame.nodes)).toEqual([
      { a: "Chips/Chip 1", b: "Chips/Chip 2", axis: "x" },
      { a: "Grid/Row 1/Card 1/Frame", b: "Grid/Row 2/Card 1/Frame", axis: "y" },
    ]);
  });

  it("예상 검사: 글자 노드는 08-*, 채우기 · 글자색은 09-01, 반경은 09-02", () => {
    const ids = designChecks(screen, frame).map((c) => `${c.ruleId} ${c.unit.split("|")[1]}`);
    expect(ids).toContain("R-DES-08-01 Head/Title");
    expect(ids).toContain("R-DES-09-02 Chips/Chip 1");
    expect(ids).not.toContain("R-DES-09-02 Chips/Chip 2");
  });

  it("구현이 디자인과 같으면 모두 PASS (알약형 반경은 999 = infinity)", () => {
    const rs = evaluateDesign(screen, frame, exact, undefined, DEFAULT_TOLERANCES);
    expect(rs.filter((r) => r.status !== "PASS")).toEqual([]);
    expect(rs).toHaveLength(designChecks(screen, frame).length);
  });

  it("행 간격 56→48: 간격 FAIL, 아래 행 위치 FAIL은 연쇄로 표시", () => {
    const o = obs(
      exact.elements.map((e) =>
        e.node === "Grid/Row 2/Card 1/Frame" ? { ...e, box: { x: 80, y: 819, width: 300, height: 400 } } : e,
      ),
    );
    const rs = evaluateDesign(screen, frame, o, undefined, DEFAULT_TOLERANCES);
    expect(status(rs, "R-DES-07-01", "Row 1/Card 1/Frame→")).toBe("FAIL");
    const pos = rs.find((r) => r.ruleId === "R-DES-06-01" && r.unit.endsWith("Row 2/Card 1/Frame"));
    expect(pos?.status).toBe("FAIL");
    expect(pos?.related).toBeUndefined(); // 앞 요소 기준 상대 위치도 다름 → 원인 자신
  });

  it("앞 요소가 밀려서 따라 밀린 요소는 연쇄 (상태는 FAIL 유지)", () => {
    const o = obs(
      exact.elements.map((e) =>
        e.node.startsWith("Grid") && e.box ? { ...e, box: { ...e.box, y: e.box.y + 10 } } : e,
      ),
    );
    const rs = evaluateDesign(screen, frame, o, undefined, DEFAULT_TOLERANCES);
    const pos = rs.find((r) => r.ruleId === "R-DES-06-01" && r.unit.endsWith("Row 2/Card 1/Frame"));
    expect(pos?.status).toBe("FAIL");
    expect(pos?.related).toEqual(["screen:/p@1440x900|Grid/Row 1/Card 1/Frame"]);
  });

  it("부모가 다른 쌍은 한쪽만 감싸는 노드가 있으면 제외 (카드 속 이미지끼리)", () => {
    const nodes = [
      node("Row 1/Card/Frame", 0, 0, 100, 200),
      node("Row 1/Card/Image", 0, 0, 100, 100),
      node("Row 2/Card/Frame", 0, 250, 100, 200),
      node("Row 2/Card/Image", 0, 250, 100, 100),
    ];
    expect(adjacentPairs(nodes)).toEqual([{ a: "Row 1/Card/Frame", b: "Row 2/Card/Frame", axis: "y" }]);
  });

  it("사이에 다른 노드가 있으면 인접 쌍이 아님", () => {
    const nodes = [node("Header", 0, 0, 1440, 80), node("Body", 0, 100, 1440, 50), node("Footer", 0, 200, 1440, 80)];
    expect(adjacentPairs(nodes)).toEqual([
      { a: "Body", b: "Footer", axis: "y" },
      { a: "Header", b: "Body", axis: "y" },
    ]);
  });

  it("알약형 반경은 높이가 달라도 같은 모양, 알약 ↔ 각진 모서리는 FAIL", () => {
    const pill = obs(
      exact.elements.map((e) =>
        e.node === "Chips/Chip 1" && e.box
          ? {
              ...e,
              box: { ...e.box, height: 40 },
              style: {
                ...style,
                backgroundColor: "#dce4db",
                radius: [20, 20, 20, 20] as [number, number, number, number],
              },
            }
          : e,
      ),
    );
    expect(status(evaluateDesign(screen, frame, pill, undefined, DEFAULT_TOLERANCES), "R-DES-09-02", "Chip 1")).toBe(
      "PASS",
    );
    const square = obs(
      exact.elements.map((e) =>
        e.node === "Chips/Chip 1"
          ? {
              ...e,
              style: { ...style, backgroundColor: "#dce4db", radius: [8, 8, 8, 8] as [number, number, number, number] },
            }
          : e,
      ),
    );
    expect(status(evaluateDesign(screen, frame, square, undefined, DEFAULT_TOLERANCES), "R-DES-09-02", "Chip 1")).toBe(
      "FAIL",
    );
  });

  it("글자 폭은 비율 허용오차, 높이는 px 허용오차", () => {
    const o = obs(
      exact.elements.map((e) =>
        e.node === "Head/Title" ? { ...e, box: { x: 80, y: 118, width: 230, height: 50 } } : e,
      ),
    );
    expect(status(evaluateDesign(screen, frame, o, undefined, DEFAULT_TOLERANCES), "R-DES-06-02", "Title")).toBe(
      "PASS",
    );
  });

  it("대체 글꼴 렌더 → FAIL, 렌더 글꼴 관측 불가 → ERROR", () => {
    const fb = obs(exact.elements.map((e) => (e.node === "Head/Title" ? { ...e, renderedFonts: ["DejaVu Sans"] } : e)));
    expect(status(evaluateDesign(screen, frame, fb, undefined, DEFAULT_TOLERANCES), "R-DES-08-01", "Title")).toBe(
      "FAIL",
    );
    const none = obs(exact.elements.map((e) => (e.node === "Head/Title" ? { ...e, renderedFonts: [] } : e)));
    expect(status(evaluateDesign(screen, frame, none, undefined, DEFAULT_TOLERANCES), "R-DES-08-01", "Title")).toBe(
      "ERROR",
    );
  });

  it("요소 없음: 위치 FAIL · 나머지 ERROR, 측정 실패: 모두 ERROR", () => {
    const missing = obs(exact.elements.map((e) => (e.node === "Head/Title" ? { node: e.node, matched: 0 } : e)));
    const rs = evaluateDesign(screen, frame, missing, undefined, DEFAULT_TOLERANCES);
    expect(status(rs, "R-DES-06-01", "Title")).toBe("FAIL");
    expect(status(rs, "R-DES-08-02", "Title")).toBe("ERROR");
    const failed = evaluateDesign(screen, frame, undefined, "build 실패", DEFAULT_TOLERANCES);
    expect(new Set(failed.map((r) => r.status))).toEqual(new Set(["ERROR"]));
  });
});
