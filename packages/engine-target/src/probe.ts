// 컨테이너 안에서 실행: 설치 → 준비 → 빌드 → 기동 → 스타일 검사 → 화면 측정 → /out/observations.json
// 사용: node probe.js <task.json> <출력 폴더>
import { spawn, spawnSync } from "node:child_process";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { arch } from "node:os";
import { chromium } from "playwright-core";
import { measureScreen } from "@fe-verdict/engine-render";
import { scanTailwind } from "@fe-verdict/engine-static";
import type { Observations } from "@fe-verdict/schema";
import type { ProbeTask } from "./task.js";

const [taskPath = "/out/task.json", outDir = "/out"] = process.argv.slice(2);
const task = JSON.parse(readFileSync(taskPath, "utf8")) as ProbeTask;
const APP = "/app";
const env = { ...process.env, ...task.env, CI: "1", COREPACK_ENABLE_DOWNLOAD_PROMPT: "0" };
const t0 = Date.now();
const log = (m: string) => console.log(`[${Math.round((Date.now() - t0) / 1000)}s] ${m}`);

const obs: Observations = {
  env: {
    image: task.image,
    arch: arch(),
    node: process.version,
    sourceRevision: task.sourceRevision,
    timezone: task.timezoneId,
    locale: task.locale,
  },
  screens: [],
  errors: [],
};
const save = () => writeFileSync(`${outDir}/observations.json`, JSON.stringify(obs, null, 1));

function sh(stage: string, cmd: string): boolean {
  log(stage);
  const r = spawnSync("bash", ["-lc", cmd], { cwd: APP, env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  writeFileSync(`${outDir}/${stage}.log`, (r.stdout ?? "") + (r.stderr ?? ""));
  if (r.status !== 0) {
    obs.errors.push({
      stage,
      message: `종료 코드 ${r.status} — ${stage}.log 마지막 줄: ${(r.stderr || r.stdout || "").trim().split("\n").slice(-3).join(" | ")}`,
    });
    return false;
  }
  return true;
}

async function waitPort(port: number, ms: number) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      const r = await fetch(`http://localhost:${port}`);
      if (r.status < 500) return true;
    } catch {
      /* 아직 기동 전 */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function main() {
  cpSync("/src", APP, { recursive: true });
  spawnSync("corepack", ["enable"], { env });
  for (const s of task.steps) if (!sh(s.name, s.run)) return;

  if (task.style) {
    log("style");
    try {
      obs.style = await scanTailwind({ root: APP, entryCss: task.style.entryCss, exclude: task.style.exclude ?? [] });
    } catch (e) {
      obs.errors.push({ stage: "style", message: String(e) });
    }
  }

  log("start");
  const server = spawn("bash", ["-lc", task.start], { cwd: APP, env, stdio: "ignore", detached: true });
  try {
    if (!(await waitPort(task.port, 60_000))) {
      obs.errors.push({ stage: "start", message: `포트 ${task.port}가 60초 안에 응답하지 않음` });
      return;
    }
    log("measure");
    const browser = await chromium.launch();
    obs.env.browser = `chromium ${browser.version()}`;
    try {
      for (const s of task.screens) {
        obs.screens.push(
          await measureScreen(browser, s, {
            baseUrl: `http://localhost:${task.port}`,
            outDir,
            locale: task.locale,
            timezoneId: task.timezoneId,
          }),
        );
      }
    } finally {
      await browser.close();
    }
  } finally {
    if (server.pid) process.kill(-server.pid, "SIGTERM");
  }
}

await main().catch((e: unknown) => obs.errors.push({ stage: "probe", message: String(e) }));
save();
log("done");
