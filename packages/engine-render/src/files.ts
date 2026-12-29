import { createHash } from "node:crypto";

/** 캡처 파일 이름: 화면(route · viewport 전체)마다 다름 — 구두점만 다른 route도 겹치지 않게 해시를 붙임 */
export function screenshotName(route: string, v: { width: number; height: number; deviceScaleFactor: number }) {
  const id = `${route}|${v.width}x${v.height}@${v.deviceScaleFactor}`;
  const h = createHash("sha256").update(id).digest("hex").slice(0, 8);
  return `screen-${route.replace(/[^\w]+/g, "_")}-${v.width}x${v.height}@${v.deviceScaleFactor}-${h}.png`;
}
