// 호스트에서 실행: 대상 소스 추출 · 보조 서비스 · 측정 컨테이너 실행 (S-5)
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Observations } from "@fe-verdict/schema";
import type { ProbeTask, ServiceSpec } from "./task.js";

export type { ProbeTask, ServiceSpec } from "./task.js";

export interface TargetRun {
  repo: string;
  revision: string;
  image: string;
  services: ServiceSpec[];
  task: Omit<ProbeTask, "sourceRevision" | "image">;
  outDir: string;
  cpus?: number;
  memory?: string;
}

function run(cmd: string, args: string[], input?: Buffer): string {
  const r = spawnSync(cmd, args, { input, encoding: "buffer", maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`${cmd} ${args.slice(0, 3).join(" ")} 실패: ${r.stderr.toString().trim()}`);
  return r.stdout.toString().trim();
}

/** 도구 저장소 루트 (컨테이너에 읽기 전용으로 마운트해 probe를 실행) */
const TOOL_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

/** 대상을 컨테이너에서 설치 · 빌드 · 기동하고 관측 결과를 받는다 */
export function runTarget(t: TargetRun): Observations {
  const revision = run("git", ["-C", t.repo, "rev-parse", t.revision]);
  const src = mkdtempSync(join(tmpdir(), "fv-src-"));
  const runId = `fv-${process.pid}-${Date.now()}`;
  const net = runId;
  const started: string[] = [];
  mkdirSync(t.outDir, { recursive: true });
  try {
    // 커밋된 파일만 (미추적 · .env · node_modules 제외)
    const tar = spawnSync("git", ["-C", t.repo, "archive", revision], { encoding: "buffer", maxBuffer: 1 << 30 });
    if (tar.status !== 0) throw new Error(`git archive 실패: ${tar.stderr.toString()}`);
    run("tar", ["-x", "-C", src], tar.stdout);

    run("docker", ["network", "create", net]);
    for (const s of t.services) {
      const name = `${runId}-${s.name}`;
      const envArgs = Object.entries(s.env).flatMap(([k, v]) => ["-e", `${k}=${v}`]);
      run("docker", ["run", "-d", "--name", name, "--network", net, "--network-alias", s.name, ...envArgs, s.image]);
      started.push(name);
    }

    const digest = run("docker", [
      "image",
      "inspect",
      "--format",
      "{{if .RepoDigests}}{{index .RepoDigests 0}}{{else}}{{.Id}}{{end}}",
      t.image,
    ]);
    const task: ProbeTask = { ...t.task, sourceRevision: revision, image: digest || t.image };
    writeFileSync(join(t.outDir, "task.json"), JSON.stringify(task, null, 1));
    const r = spawnSync(
      "docker",
      [
        "run",
        "--rm",
        "--network",
        net,
        "--cpus",
        String(t.cpus ?? 4),
        "--memory",
        t.memory ?? "6g",
        // Chromium 공유 메모리: 호스트 IPC를 같이 쓰지 않고 컨테이너 안 /dev/shm만 키운다
        "--shm-size",
        "1g",
        "-v",
        `${src}:/src:ro`,
        "-v",
        `${TOOL_ROOT}:/fv:ro`,
        "-v",
        `${resolve(t.outDir)}:/out`,
        t.image,
        "node",
        "/fv/packages/engine-target/dist/probe.js",
        "/out/task.json",
        "/out",
      ],
      { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
    );
    writeFileSync(join(t.outDir, "probe.log"), (r.stdout ?? "") + (r.stderr ?? ""));
    try {
      return JSON.parse(readFileSync(join(t.outDir, "observations.json"), "utf8")) as Observations;
    } catch {
      throw new Error(`측정 컨테이너가 결과를 남기지 않음 (종료 코드 ${r.status}) — probe.log 확인`);
    }
  } finally {
    for (const n of started) spawnSync("docker", ["rm", "-f", n]);
    spawnSync("docker", ["network", "rm", net]);
    rmSync(src, { recursive: true, force: true });
  }
}
