import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Browser } from "playwright-core";
import type { ElementObservation, Mapping, ScreenObservation, Viewport } from "@fe-verdict/schema";
import { cssColorToHex } from "./color.js";
import { screenshotName } from "./files.js";
import { measureInPage, type RawElement } from "./measure.js";

export interface ScreenTask {
  route: string;
  viewport: Viewport;
  mappings: Mapping[];
}

export interface RenderOptions {
  baseUrl: string;
  outDir: string;
  locale: string;
  timezoneId: string;
}

// 렌더 고정 조건 (S-5): 시계(Date.now · new Date()) · 난수 고정, 애니메이션 끔, 글꼴 로드 대기
const FIXED_TIME = Date.parse("2026-01-01T00:00:00Z");
const FREEZE = `(() => {
  let s = 42; Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
})()`;

const NO_MOTION =
  "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}";

/** 화면 하나를 측정한다: 매핑 요소의 상자 · 계산 스타일 · 실제 렌더 글꼴, 전체 캡처 */
export async function measureScreen(
  browser: Browser,
  task: ScreenTask,
  opt: RenderOptions,
): Promise<ScreenObservation> {
  const ctx = await browser.newContext({
    viewport: { width: task.viewport.width, height: task.viewport.height },
    deviceScaleFactor: task.viewport.deviceScaleFactor,
    locale: opt.locale,
    timezoneId: opt.timezoneId,
    reducedMotion: "reduce",
    colorScheme: "light",
  });
  try {
    await ctx.addInitScript(FREEZE);
    await ctx.clock.setFixedTime(FIXED_TIME);
    const page = await ctx.newPage();
    await page.goto(opt.baseUrl + task.route, { waitUntil: "load" });
    await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => undefined);
    await page.addStyleTag({ content: NO_MOTION });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    await page.evaluate(`window.__fvColor = ${cssColorToHex.toString()}`);
    const raw: RawElement[] = await page.evaluate(measureInPage, task.mappings);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument", { depth: 0 });
    const elements: ElementObservation[] = [];
    for (const r of raw) {
      const e: ElementObservation = { node: r.node, matched: r.matched };
      if (r.box) e.box = r.box;
      if (r.style) e.style = r.style;
      if (r.tag) {
        const { nodeId } = await cdp.send("DOM.querySelector", {
          nodeId: root.nodeId,
          selector: `[data-fv-probe="${r.tag}"]`,
        });
        if (nodeId) {
          const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
          e.renderedFonts = fonts.map((f) => f.familyName);
        }
      }
      elements.push(e);
    }

    const png = await page.screenshot({ fullPage: true });
    const file = screenshotName(task.route, task.viewport);
    await writeFile(join(opt.outDir, file), png);
    return {
      route: task.route,
      viewport: task.viewport,
      elements,
      screenshot: { file, sha256: createHash("sha256").update(png).digest("hex") },
    };
  } catch (err) {
    return { route: task.route, viewport: task.viewport, elements: [], error: String(err) };
  } finally {
    await ctx.close();
  }
}
