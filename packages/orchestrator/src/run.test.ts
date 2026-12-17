import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { writePsdBuffer } from "ag-psd";
import { psdToSnapshot } from "@fe-verdict/adapter-psd";
import type { Observations } from "@fe-verdict/schema";
import { approve } from "@fe-verdict/store";
import { stringify } from "yaml";
import { productsDesign } from "../../../fixtures/figmamcp/make-psd.ts";
import { approvalPath, verify } from "./run.js";

const dir = mkdtempSync(join(tmpdir(), "fv-orch-"));
const keyDir = join(dir, "key");
const psdPath = join(dir, "d.psd");
writeFileSync(psdPath, writePsdBuffer(productsDesign("design"), { invalidateTextLayers: true }));
const snap = psdToSnapshot(writePsdBuffer(productsDesign("design"), { invalidateTextLayers: true }), "d.psd");
const node = (id: string) => snap.frames[0]?.nodes.find((n) => n.id === id) ?? expect.unreachable(id);

const contract = (hash = snap.source.contentHash) => ({
  version: 1,
  target: {
    repo: ".",
    runtime: { image: "img", steps: [], start: "start", port: 3000 },
  },
  design: {
    source: { adapter: "psd", path: "d.psd" },
    snapshot: { contentHash: hash },
    screens: [
      {
        route: "/p",
        viewport: { width: 1440, height: 900 },
        frame: "document",
        mappings: [
          { node: "Grid/Row 1/Card 1/Frame", selector: "a", index: 0 },
          { node: "Grid/Row 2/Card 1/Frame", selector: "a", index: 4 },
        ],
      },
    ],
  },
  rules: { "R-DES-*": "error" },
});

const style = (bg: string) => ({
  fontFamily: "x",
  fontWeight: 400,
  fontSize: 16,
  letterSpacing: 0,
  color: "#000000",
  backgroundColor: bg,
  radius: [0, 0, 0, 0] as [number, number, number, number],
});
// 구현: 첫 행은 디자인과 같고, 둘째 행은 간격이 48 (디자인 56)
const engine = (): Observations => {
  const a = node("Grid/Row 1/Card 1/Frame").box;
  return {
    env: {
      image: "img@sha256:x",
      arch: "arm64",
      node: "v24",
      sourceRevision: "r",
      timezone: "Asia/Seoul",
      locale: "ko-KR",
    },
    errors: [],
    screens: [
      {
        route: "/p",
        viewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
        elements: [
          { node: "Grid/Row 1/Card 1/Frame", matched: 1, box: a, style: style("#00000000") },
          {
            node: "Grid/Row 2/Card 1/Frame",
            matched: 1,
            box: { ...a, y: a.y + a.height + 48 },
            style: style("#00000000"),
          },
        ],
      },
    ],
  };
};

let n = 0;
async function run(c: unknown, sign = true) {
  const p = join(dir, `c${++n}.yaml`);
  writeFileSync(p, stringify(c));
  const a = approve(c, "test", "2026-12-17T00:00:00Z", keyDir);
  if (sign) writeFileSync(approvalPath(p), JSON.stringify(a));
  return verify({ contractPath: p, outRoot: join(dir, `out${n}`), trustedPublicKeys: [a.publicKey], engine });
}

describe("verify (가짜 엔진)", () => {
  it("행 간격 차이 → BLOCKED, 간격 · 아래 행 위치가 FAIL", async () => {
    const r = await run(contract());
    expect(r.verdict.overall).toBe("BLOCKED");
    const fails = r.verdict.results.filter((x) => x.status === "FAIL").map((x) => x.ruleId);
    expect(fails.sort()).toEqual(["R-DES-06-01", "R-DES-07-01"]);
  });

  it("같은 입력 → 같은 판정 · 같은 결과", async () => {
    const a = await run(contract());
    const b = await run(contract());
    expect(b.verdict).toEqual(a.verdict);
  });

  it("서명 없는 계약 → 입력 무결성 위반으로 BLOCKED", async () => {
    const r = await run(contract(), false);
    expect(r.verdict.reasons.map((x) => x.message).join()).toContain("계약 승인(서명) 없음");
  });

  it("승인된 것과 다른 디자인 원천 → 입력 무결성 위반", async () => {
    const r = await run(contract("0".repeat(64)));
    expect(r.verdict.reasons.map((x) => x.message).join()).toContain("디자인 원천이 승인된 것과 다름");
  });

  it("규칙을 끄면 예상 검사에서 빠지고, 낮추면 경고", async () => {
    const r = await run({ ...contract(), rules: { "R-DES-*": "error", "R-DES-07-01": "warn", "R-DES-06-01": "off" } });
    expect(r.verdict.results.some((x) => x.ruleId === "R-DES-06-01")).toBe(false);
    expect(r.verdict.warnings.map((x) => x.status)).toEqual(["FAIL"]);
    expect(r.verdict.overall).toBe("APPROVED");
    expect(r.levels.filter((l) => l.relaxed).map((l) => l.source)).toContain('rules["R-DES-07-01"]');
  });
});
