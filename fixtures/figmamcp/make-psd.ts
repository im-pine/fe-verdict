// FigmaMcp 상품 목록(Product List, 1440) 디자인을 PSD로 만든다.
// 기준값: S-1 (docs/tech/spikes/s1-figma.md) — Figma MCP로 얻은 노드 좌표 · 변수 · 글자 스타일.
// 실행: node fixtures/figmamcp/make-psd.ts <출력.psd> [design|impl]
//   design = Figma 기준값 그대로 (구현과 차이 3개: 행 간격 · 카드 높이 · 칩 높이)
//   impl   = S-1 실측값에 맞춘 판 (정상 fixture: 디자인 규칙이 모두 PASS여야 함)
import { writeFileSync } from "node:fs";
import { writePsdBuffer, type Layer } from "ag-psd";

type Rgb = [number, number, number];
const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const C = {
  bgPage: "#f8f2eb",
  bgSection: "#ece1d1",
  heading: "#4d3121",
  body: "#684432",
  caption: "#805940",
  action: "#607e5f",
};

function pixels(w: number, h: number, rgb: Rgb) {
  const W = Math.max(1, Math.ceil(w));
  const H = Math.max(1, Math.ceil(h));
  const data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) data.set([...rgb, 255], i * 4);
  return { width: W, height: H, data };
}
const px = (value: number) => ({ units: "Pixels" as const, value });

function shape(name: string, x: number, y: number, w: number, h: number, fill?: string, radius = 0): Layer {
  const rgb = fill ? hex(fill) : ([0, 0, 0] as Rgb);
  return {
    name,
    left: Math.floor(x),
    top: Math.floor(y),
    imageData: pixels(w, h, rgb),
    ...(fill ? { vectorFill: { type: "color" as const, color: { r: rgb[0], g: rgb[1], b: rgb[2] } } } : {}),
    vectorOrigination: {
      keyDescriptorList: [
        {
          keyOriginType: radius ? 2 : 1,
          keyOriginShapeBoundingBox: { top: px(y), left: px(x), bottom: px(y + h), right: px(x + w) },
          ...(radius
            ? {
                keyOriginRRectRadii: {
                  topLeft: px(radius),
                  topRight: px(radius),
                  bottomRight: px(radius),
                  bottomLeft: px(radius),
                },
              }
            : {}),
        },
      ],
    },
  };
}

interface TextStyle {
  font: string;
  size: number;
  leading: number;
  /** Figma 자간 % → PSD 1/1000 em */
  trackingPct: number;
}
const H1: TextStyle = { font: "NotoSansKR-Bold", size: 40, leading: 50, trackingPct: -2.5 };
const BODY_MD: TextStyle = { font: "NotoSansKR-Regular", size: 16, leading: 25.6, trackingPct: 0 };
const BODY_SM: TextStyle = { font: "NotoSansKR-Regular", size: 14, leading: 21, trackingPct: 0 };

function text(
  name: string,
  content: string,
  x: number,
  y: number,
  w: number,
  h: number,
  s: TextStyle,
  color: string,
): Layer {
  const rgb = hex(color);
  return {
    name,
    left: Math.floor(x),
    top: Math.floor(y),
    imageData: pixels(w, h, rgb),
    text: {
      text: content,
      shapeType: "box",
      boxBounds: [0, 0, w, h],
      transform: [1, 0, 0, 1, x, y],
      style: {
        font: { name: s.font },
        fontSize: s.size,
        leading: s.leading,
        autoLeading: false,
        tracking: s.trackingPct * 10,
        fillColor: { r: rgb[0], g: rgb[1], b: rgb[2] },
      },
    },
  };
}

const group = (name: string, children: Layer[]): Layer => ({ name, opened: true, children });

export function productsDesign(variant: "design" | "impl") {
  const v =
    variant === "design"
      ? // Figma 기준값 (S-1)
        {
          rowGap: 56,
          cardH: 404.5,
          chipH: [41, 43, 43, 43, 43],
          cardW: 300.5,
          colGap: 26,
          footerY: 1816.5,
          gridY: 371,
          chipX: [80, 149, 242, 328, 428],
          chipW: [57, 81, 74, 88, 103],
          descW: 344,
          count: [1244, 45],
        }
      : // 구현 실측값 (/products @1440, 2026-12-17) — 디자인 규칙이 모두 PASS해야 하는 대조군
        {
          rowGap: 48,
          cardH: 400,
          chipH: [40, 40, 40, 40, 40],
          cardW: 302,
          colGap: 24,
          footerY: 1760.5,
          gridY: 368.5,
          chipX: [80, 149, 243, 330, 431],
          chipW: [57, 82, 75, 89, 106],
          descW: 351,
          count: [1248, 46],
        };
  const { chipX, chipW } = v;
  const rows = [0, 1, 2].map((r) => {
    const y = v.gridY + r * (v.cardH + v.rowGap);
    return group(
      `Row ${r + 1}`,
      [0, 1, 2, 3].map((c) => {
        const x = 80 + c * (v.cardW + v.colGap);
        return group(`Card ${c + 1}`, [
          shape("Frame", x, y, v.cardW, v.cardH),
          shape("Image", x, y, v.cardW, v.cardW, C.bgSection, 12),
        ]);
      }),
    );
  });
  const height = v.footerY + 252;
  return {
    width: 1440,
    height: Math.ceil(height),
    children: [
      shape("Background", 0, 0, 1440, height, C.bgPage),
      shape("Header", 0, 0, 1440, 80),
      group("Page Head", [
        shape("Background", 0, 80, 1440, 168, C.bgSection),
        text("Title", "All Products", 80, 118, 226, 50, H1, C.heading),
        text(
          "Description",
          "오늘 구운 빵과 디저트, 음료를 한 곳에서 만나보세요.",
          80,
          180,
          v.descW,
          26,
          BODY_MD,
          C.body,
        ),
      ]),
      group("Filter Bar", [
        group(
          "Chips",
          // 선택된 칩(전체)만 채우기(action-primary), 나머지는 테두리만 — 1차 스냅샷은 테두리를 다루지 않음
          chipX.map((x, i) =>
            shape(`Chip ${i + 1}`, x, 288, chipW[i] ?? 0, v.chipH[i] ?? 0, i === 0 ? C.action : undefined, 999),
          ),
        ),
        text("Count", "총 12개", v.count[0] ?? 0, 299, v.count[1] ?? 0, 21, BODY_SM, C.caption),
      ]),
      group("Grid", rows),
      shape("Footer", 0, v.footerY, 1440, 252),
    ],
  };
}

const [out, variant = "design"] = process.argv.slice(2);
if (out) {
  if (variant !== "design" && variant !== "impl") throw new Error("variant: design | impl");
  writeFileSync(out, writePsdBuffer(productsDesign(variant), { invalidateTextLayers: true }));
  console.log(`wrote ${out} (${variant})`);
}
