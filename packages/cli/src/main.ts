#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { userInfo } from "node:os";
import { join, resolve } from "node:path";
import { Command } from "commander";
import { psdAdapter } from "@fe-verdict/adapter-psd";
import { approvalPath, loadContract, verify } from "@fe-verdict/orchestrator";
import { renderReport } from "@fe-verdict/report";
import type { Overall } from "@fe-verdict/schema";
import { approve, loadOrCreateKey } from "@fe-verdict/store";

/** 전체 판정 → 종료 코드 (verdict-and-data §5: 네 판정과 실행 불가를 구분) */
export const EXIT: Record<Overall | "TOOL_ERROR", number> = {
  APPROVED: 0,
  BLOCKED: 1,
  PENDING: 2,
  CONDITIONAL: 3,
  TOOL_ERROR: 10,
};

const program = new Command("fe-verdict").description("웹 프론트엔드 결과물을 승인된 디자인 · 규칙과 대조해 판정");

program
  .command("verify")
  .argument("<contract>", "검증 계약 (YAML)")
  .option("-o, --out <dir>", "실행 기록 폴더", "fe-verdict-runs")
  .option("--trust <pem...>", "추가로 신뢰할 승인 공개 키 파일")
  .action(async (contract: string, o: { out: string; trust?: string[] }) => {
    const trusted = [loadOrCreateKey().publicKey, ...(o.trust ?? []).map((p) => readFileSync(p, "utf8"))];
    const rec = await verify({ contractPath: contract, outRoot: o.out, trustedPublicKeys: trusted });
    const dir = resolve(o.out, rec.runId);
    writeFileSync(join(dir, "report.html"), renderReport(rec));
    const v = rec.verdict;
    const req = v.results.filter((r) => r.level === "required");
    const n = (s: string) => req.filter((r) => r.status === s).length;
    console.log(`판정: ${v.overall}`);
    for (const r of v.reasons) console.log(`  - [${r.overall}] ${r.message}${r.keys ? ` (${r.keys.length}건)` : ""}`);
    console.log(
      `필수 ${req.length}개: PASS ${n("PASS")} · FAIL ${n("FAIL")} · ERROR ${n("ERROR")} · NOT_RUN ${n("NOT_RUN")} · NO_REFERENCE ${n("NO_REFERENCE")}`,
    );
    console.log(`경고 ${v.warnings.filter((r) => r.status !== "PASS").length}건`);
    console.log(`결과: ${join(dir, "results.json")}\n보고: ${join(dir, "report.html")}`);
    process.exitCode = EXIT[v.overall];
  });

program
  .command("approve")
  .argument("<contract>", "승인할 검증 계약 (YAML)")
  .option("--approver <name>", "승인자", userInfo().username)
  .description("계약 내용에 서명한다 (키: ~/.config/fe-verdict/signing-key.pem, 권한 600)")
  .action((contract: string, o: { approver: string }) => {
    const loaded = loadContract(contract);
    const a = approve(loaded.raw, o.approver, new Date().toISOString());
    writeFileSync(approvalPath(loaded.path), JSON.stringify(a, null, 1));
    console.log(`승인: ${approvalPath(loaded.path)}\n내용 해시 ${a.contentHash}`);
  });

program
  .command("snapshot")
  .argument("<design>", "디자인 원천 파일 (PSD)")
  .description("디자인 스냅샷과 원천 해시를 보여 준다 (계약 design.snapshot.contentHash에 적을 값)")
  .option("--json", "스냅샷 전체를 JSON으로")
  .action(async (path: string, o: { json?: boolean }) => {
    const s = await psdAdapter.load(path);
    if (o.json) return console.log(JSON.stringify(s, null, 1));
    console.log(`원천 ${s.source.fileName} (${s.source.adapter})\ncontentHash ${s.source.contentHash}`);
    for (const f of s.frames) {
      console.log(`프레임 ${f.id} ${f.width}×${f.height}, 노드 ${f.nodes.length}개`);
      for (const n of f.nodes)
        console.log(`  ${n.kind.padEnd(5)} ${n.id}  (${n.box.x}, ${n.box.y}) ${n.box.width}×${n.box.height}`);
    }
  });

program.parseAsync().catch((e: unknown) => {
  console.error(`실행 불가: ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = EXIT.TOOL_ERROR;
});
