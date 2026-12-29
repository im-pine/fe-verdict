import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { readPsd, type Layer, type Psd } from "ag-psd";
import { parsePostScriptName, sha256, toHex, type DesignAdapter } from "@fe-verdict/design-core";
import {
  DESIGN_SNAPSHOT_FORMAT,
  type Box,
  type DesignNode,
  type DesignSnapshot,
  type DesignText,
} from "@fe-verdict/schema";

export const ADAPTER_ID = "psd@1";

type Rgb = { r: number; g: number; b: number };
const isRgb = (c: unknown): c is Rgb => typeof c === "object" && c !== null && "r" in c && "g" in c && "b" in c;
const colorHex = (c: unknown) => (isRgb(c) ? toHex(c.r, c.g, c.b) : undefined);

/** 레이어 경계. 상자형 글자는 글자 상자(줄 상자 기준), 그 밖은 픽셀 경계 */
function layerBox(layer: Layer): Box {
  const t = layer.text;
  if (t?.shapeType === "box" && t.boxBounds && t.transform) {
    const [l = 0, top = 0, r = 0, b = 0] = t.boxBounds;
    const [, , , , tx = 0, ty = 0] = t.transform;
    return { x: tx + l, y: ty + top, width: r - l, height: b - top };
  }
  // 도형은 벡터 원본 상자(소수 좌표 유지)를 우선
  const bb = layer.vectorOrigination?.keyDescriptorList?.[0]?.keyOriginShapeBoundingBox;
  if (bb) {
    return {
      x: bb.left.value,
      y: bb.top.value,
      width: bb.right.value - bb.left.value,
      height: bb.bottom.value - bb.top.value,
    };
  }
  const left = layer.left ?? 0;
  const top = layer.top ?? 0;
  return { x: left, y: top, width: (layer.right ?? left) - left, height: (layer.bottom ?? top) - top };
}

function layerText(layer: Layer): DesignText | undefined {
  const t = layer.text;
  if (!t) return undefined;
  const s = t.style ?? {};
  const size = s.fontSize ?? 12;
  const { family, weight } = parsePostScriptName(s.font?.name ?? "Unknown");
  const color = colorHex(s.fillColor);
  const text: DesignText = {
    content: t.text,
    family,
    weight: s.fauxBold ? Math.max(weight, 700) : weight,
    size,
    // 자간: 1/1000 em → px
    letterSpacing: ((s.tracking ?? 0) / 1000) * size,
    raw: { font: s.font?.name, tracking: s.tracking, leading: s.leading, autoLeading: s.autoLeading },
  };
  if (s.autoLeading === false && s.leading !== undefined) text.lineHeight = s.leading;
  if (color) text.color = color;
  return text;
}

function layerRadius(layer: Layer): DesignNode["radius"] {
  const radii = layer.vectorOrigination?.keyDescriptorList?.[0]?.keyOriginRRectRadii;
  if (!radii) return undefined;
  return [radii.topLeft.value, radii.topRight.value, radii.bottomRight.value, radii.bottomLeft.value];
}

function kindOf(layer: Layer): DesignNode["kind"] {
  if (layer.children) return "group";
  if (layer.text) return "text";
  if (layer.vectorFill || layer.vectorOrigination) return "shape";
  return "image";
}

function unionBox(boxes: Box[]): Box {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  const r = Math.max(...boxes.map((b) => b.x + b.width));
  const btm = Math.max(...boxes.map((b) => b.y + b.height));
  return { x, y, width: r - x, height: btm - y };
}

function walk(layers: Layer[], parent: string | undefined, out: DesignNode[]) {
  const used = new Map<string, number>();
  for (const layer of layers) {
    const name = layer.name ?? "(이름 없음)";
    // 같은 부모 안 같은 이름은 #2, #3 … 로 구분 (ID는 경로)
    const n = (used.get(name) ?? 0) + 1;
    used.set(name, n);
    const id = (parent ? parent + "/" : "") + name + (n > 1 ? `#${n}` : "");
    const node: DesignNode = {
      id,
      kind: kindOf(layer),
      name,
      box: layerBox(layer),
      visible: !layer.hidden,
      opacity: layer.opacity ?? 1,
    };
    if (parent) node.parent = parent;
    const fill = layer.vectorFill?.type === "color" ? colorHex(layer.vectorFill.color) : undefined;
    if (fill) node.fill = fill;
    const radius = layerRadius(layer);
    if (radius) node.radius = radius;
    const text = layerText(layer);
    if (text) node.text = text;
    out.push(node);
    if (layer.children) {
      const start = out.length;
      walk(layer.children, id, out);
      // PSD 그룹은 자기 상자가 없다 → 보이는 직계 자식 상자의 합집합
      if (node.box.width === 0 && node.box.height === 0) {
        const kids = out
          .slice(start)
          .filter((c) => c.parent === id && c.visible && c.box.width > 0 && c.box.height > 0);
        if (kids.length) node.box = unionBox(kids.map((c) => c.box));
      }
    }
  }
}

/** PSD 바이트 → 디자인 스냅샷 (문서 = 프레임 하나) */
export function psdToSnapshot(bytes: Uint8Array, fileName: string): DesignSnapshot {
  const psd: Psd = readPsd(bytes, { skipLayerImageData: true, skipCompositeImageData: true, skipThumbnail: true });
  const nodes: DesignNode[] = [];
  walk(psd.children ?? [], undefined, nodes);
  return {
    format: DESIGN_SNAPSHOT_FORMAT,
    source: { tool: "photoshop", adapter: ADAPTER_ID, fileName, contentHash: sha256(bytes) },
    // PSD = 정보 수준 L2 (design-sources §4): 토큰 · 자동 레이아웃 · 컴포넌트 없음
    capabilities: {
      geometry: "full",
      styles: "partial",
      textMetrics: "partial",
      tokenRefs: "none",
      tokenNames: "none",
      raster: "none",
      layout: "none",
      components: "none",
    },
    frames: [{ id: "document", name: fileName, width: psd.width, height: psd.height, nodes }],
  };
}

export const psdAdapter: DesignAdapter = {
  id: ADAPTER_ID,
  async load(path) {
    return psdToSnapshot(await readFile(path), basename(path));
  },
};
