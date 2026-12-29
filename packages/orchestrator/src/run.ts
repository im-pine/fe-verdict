// 실행 하나: 계약 확인 → 디자인 스냅샷 → 예상 검사 펼치기 → 엔진 → 규칙 판정 → 전체 판정 → 기록
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { psdAdapter } from "@fe-verdict/adapter-psd";
import {
  DEFAULT_TOLERANCES,
  STYLE_RUN_UNIT,
  STY_RULE_OF,
  designChecks,
  evaluateDesign,
  evaluateStyle,
  judge,
  resolveLevel,
  styleChecks,
  type DesignScreen,
  type LevelConfig,
  type ResolvedLevel,
} from "@fe-verdict/core";
import { contentHash } from "@fe-verdict/design-core";
import { runTarget, type TargetRun } from "@fe-verdict/engine-target";
import type {
  DesignFrame,
  DesignSnapshot,
  Expectation,
  Observations,
  Result,
  StyleGroup,
  Verdict,
} from "@fe-verdict/schema";
import { checkApproval, writeOnce, type Approval } from "@fe-verdict/store";
import { loadContract, type Contract } from "./contract.js";

export interface VerifyOptions {
  contractPath: string;
  /** 실행 기록 폴더의 상위 */
  outRoot: string;
  trustedPublicKeys: string[];
  /** 판정 시각 (기본: 실행 시작) */
  now?: string;
  /** 엔진 교체 (테스트용) */
  engine?: (t: TargetRun) => Observations;
}

export interface CheckLevel extends ResolvedLevel {
  ruleId: string;
  unit: string;
}

export interface RunRecord {
  format: "fe-verdict.run/1";
  runId: string;
  startedAt: string;
  finishedAt: string;
  contract: { path: string; contentHash: string; approval?: Approval };
  design?: DesignSnapshot["source"] & { capabilities: DesignSnapshot["capabilities"] };
  env: Observations["env"];
  engineErrors: Observations["errors"];
  screenshots: { route: string; width: number; file: string; sha256: string }[];
  levels: CheckLevel[];
  verdict: Verdict;
}

export const approvalPath = (contractPath: string) => `${contractPath}.approval.json`;

const DEFAULT_LEVEL = "required" as const;

function screensOf(c: Contract, snapshot: DesignSnapshot | undefined): { screen: DesignScreen; frame: DesignFrame }[] {
  return (c.design?.screens ?? []).map((s) => {
    const frame = snapshot?.frames.find((f) => f.id === s.frame) ?? {
      id: s.frame,
      name: s.frame,
      width: 0,
      height: 0,
      nodes: [],
    };
    const kind = new Map(frame.nodes.map((n) => [n.id, n.kind]));
    const mappings = s.mappings.map((m) => ({
      node: m.node,
      selector: m.selector,
      ...(m.text !== undefined ? { text: m.text } : {}),
      ...(m.index !== undefined ? { index: m.index } : {}),
      measure: kind.get(m.node) === "text" ? ("text" as const) : ("box" as const),
    }));
    return { screen: { route: s.route, viewport: s.viewport, frame: s.frame, mappings }, frame };
  });
}

export async function verify(opt: VerifyOptions): Promise<RunRecord> {
  const startedAt = new Date().toISOString();
  const runId = `run-${startedAt.replace(/[-:]/g, "").replace(/\..*/, "")}`;
  const runDir = resolve(opt.outRoot, runId);
  if (existsSync(runDir)) throw new Error(`실행 기록이 이미 있음: ${runDir}`);

  const loaded = loadContract(opt.contractPath);
  const c = loaded.contract;
  const integrity: string[] = [];

  // 1) 계약 승인
  const apPath = approvalPath(loaded.path);
  const approval = existsSync(apPath) ? (JSON.parse(readFileSync(apPath, "utf8")) as Approval) : undefined;
  integrity.push(...checkApproval(loaded.raw, approval, opt.trustedPublicKeys).map((m) => `계약: ${m}`));

  // 2) 디자인 스냅샷 (승인된 원천과 같은지)
  let snapshot: DesignSnapshot | undefined;
  if (c.design) {
    snapshot = await psdAdapter.load(resolve(loaded.dir, c.design.source.path));
    if (snapshot.source.contentHash !== c.design.snapshot.contentHash)
      integrity.push(
        `디자인 원천이 승인된 것과 다름 (승인 ${c.design.snapshot.contentHash.slice(0, 12)} · 실제 ${snapshot.source.contentHash.slice(0, 12)})`,
      );
  }
  const screens = screensOf(c, snapshot);

  // 3) 엔진 (컨테이너)
  const run = opt.engine ?? runTarget;
  const rt = c.target.runtime;
  const obs = run({
    repo: resolve(loaded.dir, c.target.repo),
    revision: c.target.revision,
    image: rt.image,
    services: rt.services,
    outDir: runDir,
    task: {
      env: rt.env,
      steps: rt.steps,
      start: rt.start,
      port: rt.port,
      ...(c.style ? { style: { entryCss: c.style.entry_css, exclude: c.style.exclude } } : {}),
      screens: screens.map((s) => s.screen),
      locale: c.target.locale,
      timezoneId: c.target.timezone,
    },
  });
  const stageError = obs.errors.find((e) => e.stage !== "style");
  const engineError = stageError ? `${stageError.stage}: ${stageError.message}` : undefined;
  const styleError = obs.errors.find((e) => e.stage === "style")?.message ?? engineError;

  // 4) 예상 검사 · 수준
  const cfg: LevelConfig = { rules: c.rules, propertyLevels: c.style?.property_levels ?? {} };
  const levels: CheckLevel[] = [];
  const addCheck = (ruleId: string, unit: string, group?: StyleGroup) =>
    levels.push({ ruleId, unit, ...resolveLevel(ruleId, DEFAULT_LEVEL, cfg, group) });
  for (const { screen, frame } of screens) for (const k of designChecks(screen, frame)) addCheck(k.ruleId, k.unit);
  if (c.style) {
    if (obs.style && !styleError) for (const k of styleChecks(obs.style.files)) addCheck(k.ruleId, k.unit, k.group);
    else for (const r of new Set(Object.values(STY_RULE_OF))) addCheck(r, STYLE_RUN_UNIT);
  }
  const active = levels.filter((l) => l.level !== null);
  const expectations: Expectation[] = active.map((l) => ({
    ruleId: l.ruleId,
    unit: l.unit,
    level: l.level ?? "required",
  }));

  // 5) 규칙 판정 (끈 규칙의 결과는 버림)
  const overrides = Object.entries(c.design?.tolerances ?? {}).filter(([, v]) => v !== undefined);
  const tol = { ...DEFAULT_TOLERANCES, ...Object.fromEntries(overrides) };
  const results: Result[] = [];
  for (const { screen, frame } of screens) {
    const so = obs.screens.find((s) => s.route === screen.route && s.viewport.width === screen.viewport.width);
    results.push(...evaluateDesign(screen, frame, so, engineError, tol));
  }
  if (c.style) {
    results.push(...evaluateStyle(obs.style, styleError));
  }
  const on = new Set(active.map((l) => `${l.ruleId}\u0000${l.unit}`));
  const kept = results.filter((r) => on.has(`${r.ruleId}\u0000${r.unit}`));

  // 6) 전체 판정 (1차: 예외 · 부채 기준 없음)
  const verdict = judge({
    expectations,
    results: kept,
    waivers: [],
    debtBaseline: { revision: "none", entries: [] },
    now: opt.now ?? startedAt,
    integrityViolations: integrity,
  });

  const record: RunRecord = {
    format: "fe-verdict.run/1",
    runId,
    startedAt,
    finishedAt: new Date().toISOString(),
    contract: { path: loaded.path, contentHash: contentHash(loaded.raw), ...(approval ? { approval } : {}) },
    ...(snapshot ? { design: { ...snapshot.source, capabilities: snapshot.capabilities } } : {}),
    env: obs.env,
    engineErrors: obs.errors,
    screenshots: obs.screens.flatMap((s) =>
      s.screenshot ? [{ route: s.route, width: s.viewport.width, ...s.screenshot }] : [],
    ),
    levels,
    verdict,
  };
  writeOnce(join(runDir, "results.json"), JSON.stringify(record, null, 1));
  return record;
}
