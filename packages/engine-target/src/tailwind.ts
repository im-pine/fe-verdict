// 대상의 Tailwind로 클래스를 해석해 임의값 · 프로젝트 밖 테마 값을 찾는다 (S-2).
// 대상 의존성은 신뢰하지 않는 코드이므로 컨테이너 안에서만 부른다 (tech-spec §6).
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { StyleFinding, StyleObservation } from "@fe-verdict/schema";
import { groupOf } from "@fe-verdict/engine-static";

interface TwNode {
  compile(
    css: string,
    o: { base: string; from: string; onDependency: (p: string) => void },
  ): Promise<{ root: "none" | { base: string; pattern: string } | null; sources: Src[] }>;
  __unstable__loadDesignSystem(css: string, o: { base: string }): Promise<DesignSystem>;
}
interface Src {
  base: string;
  pattern: string;
  negated: boolean;
}
interface DesignSystem {
  candidatesToCss(c: string[]): (string | null)[];
  parseCandidate(c: string): Candidate[];
}
interface Candidate {
  kind: string;
  value?: { kind: string; value: string } | null;
}
interface ScannerT {
  scan(): string[];
  files: string[];
  getCandidatesWithPositions(i: { content: string; extension: string }): { candidate: string; position: number }[];
}

/** exports 맵이 package.json을 막을 수 있어 node_modules를 직접 따라 올라가며 찾는다 */
function pkgDir(name: string, from: string): string | null {
  for (let d = fs.realpathSync(from); ; d = path.dirname(d)) {
    const c = path.join(d, "node_modules", name);
    if (fs.existsSync(path.join(c, "package.json"))) return fs.realpathSync(c);
    if (d === path.dirname(d)) return null;
  }
}

function entryOf(dir: string, esm: boolean): string {
  const pj = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")) as {
    exports?: unknown;
    main?: string;
  };
  const cond = esm ? "import" : "require";
  const pick = (x: unknown): string | null => {
    if (typeof x === "string") return x;
    if (x && typeof x === "object") {
      const o = x as Record<string, unknown>;
      return pick(o["."] ?? o[cond] ?? o.default ?? null);
    }
    return null;
  };
  return path.join(dir, pick(pj.exports) ?? pj.main ?? "index.js");
}

function resolveFromTarget(root: string, name: string, esm: boolean): string {
  for (const via of [null, "@tailwindcss/postcss", "@tailwindcss/vite", "@tailwindcss/turbopack", "@tailwindcss/cli"]) {
    const base = via ? pkgDir(via, root) : root;
    if (!base) continue;
    const d = pkgDir(name, base);
    if (d) return entryOf(d, esm);
  }
  throw new Error(`대상에서 ${name}을 찾지 못함`);
}

const lineCol = (text: string, pos: number): [number, number] => {
  const lines = text.slice(0, pos).split("\n");
  return [lines.length, (lines.at(-1)?.length ?? 0) + 1];
};

export interface ScanOptions {
  root: string;
  /** 진입 CSS (대상 루트 기준) */
  entryCss: string;
  /** 검사 제외 (대상 루트 기준 경로 접두) */
  exclude?: string[];
}

/** 대상 소스의 하드코딩 후보를 모은다. 판정(상태)은 core가 한다 */
export async function scanTailwind(opt: ScanOptions): Promise<StyleObservation> {
  const { root } = opt;
  const tw = (await import(pathToFileURL(resolveFromTarget(root, "@tailwindcss/node", true)).href)) as TwNode;
  const oxidePath = resolveFromTarget(root, "@tailwindcss/oxide", false);
  const { Scanner } = createRequire(oxidePath)(oxidePath) as { Scanner: new (o: { sources: Src[] }) => ScannerT };
  const twDir = pkgDir("tailwindcss", root);
  const version = twDir
    ? (JSON.parse(fs.readFileSync(path.join(twDir, "package.json"), "utf8")) as { version: string }).version
    : "unknown";

  const entry = path.join(root, opt.entryCss);
  const css = fs.readFileSync(entry, "utf8");
  const deps: string[] = [];
  const compiler = await tw.compile(css, { base: path.dirname(entry), from: entry, onDependency: (p) => deps.push(p) });
  const ds = await tw.__unstable__loadDesignSystem(css, { base: path.dirname(entry) });

  // 프로젝트 토큰: 진입 CSS와 import된 프로젝트 CSS의 사용자 정의 속성 (값 → 이름)
  const ownCss = [entry, ...deps.filter((d) => d.endsWith(".css") && !d.includes("node_modules"))];
  const tokenByValue = new Map<string, string[]>();
  const projectVars = new Set<string>();
  for (const f of ownCss) {
    for (const m of fs.readFileSync(f, "utf8").matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      const name = m[1] ?? "";
      projectVars.add(name);
      const v = (m[2] ?? "").trim().toLowerCase();
      tokenByValue.set(v, [...(tokenByValue.get(v) ?? []), name]);
    }
  }

  const sources: Src[] =
    compiler.root === "none"
      ? compiler.sources
      : [
          { base: compiler.root?.base ?? root, pattern: compiler.root?.pattern ?? "**/*", negated: false },
          ...compiler.sources,
        ];
  const scanner = new Scanner({ sources });
  scanner.scan();
  const exclude = opt.exclude ?? [];
  const files = scanner.files
    .filter((f) => /\.(tsx?|jsx?|mdx?|html)$/.test(f))
    .filter((f) => !exclude.some((e) => path.relative(root, f).startsWith(e)))
    .sort();

  const findings: StyleFinding[] = [];
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const cands = scanner.getCandidatesWithPositions({ content, extension: path.extname(file).slice(1) });
    const uniq = [...new Set(cands.map((c) => c.candidate))];
    const out = ds.candidatesToCss(uniq);
    const cssOf = new Map(uniq.map((c, i) => [c, out[i] ?? null]));
    for (const { candidate, position } of cands) {
      const cssText = cssOf.get(candidate);
      if (!cssText) continue; // Tailwind가 클래스로 인정하지 않는 문자열
      const parsed = ds.parseCandidate(candidate)[0];
      if (!parsed) continue;
      let raw: string | null = null;
      let form = "";
      if (parsed.kind === "arbitrary") {
        raw = (parsed as unknown as { value: string }).value;
        form = "arbitrary-property";
      } else if (parsed.value?.kind === "arbitrary") {
        raw = parsed.value.value;
        form = "arbitrary-value";
      } else {
        const vars = [...cssText.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1] ?? "");
        const foreign = vars.filter((v) => /^--color-/.test(v) && !projectVars.has(v));
        if (foreign.length) {
          raw = foreign.join(",");
          form = "non-project-theme-color";
        }
      }
      if (raw === null || /^var\(/.test(raw)) continue; // 변수 참조 임의값은 별도 규칙(R-STY-05-03)
      const declarations = [
        ...cssText.replace(/@property[^{]*\{[^}]*\}/g, "").matchAll(/^\s*([\w-]+)\s*:\s*([^;]+);/gm),
      ].map((m) => `${m[1]}: ${(m[2] ?? "").trim()}`);
      const prop = declarations[0]?.split(":")[0] ?? "";
      const [line, column] = lineCol(content, position);
      findings.push({
        file: path.relative(root, file),
        line,
        column,
        candidate,
        form,
        group: form === "non-project-theme-color" ? "color" : groupOf(prop),
        raw,
        declarations,
        tokenSuggestions: tokenByValue.get(raw.toLowerCase()) ?? [],
      });
    }
  }
  return { tailwindVersion: version, files: files.map((f) => path.relative(root, f)), findings };
}
