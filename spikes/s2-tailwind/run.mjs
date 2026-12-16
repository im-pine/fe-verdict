// S-2: 대상(FigmaMcp)의 Tailwind 컴파일러로 클래스 → CSS 해석 → 하드코딩 탐지 · 토큰 제안
// 사용: node run.mjs <대상 루트> <진입 CSS (대상 루트 기준)>
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [root, entryRel = "src/app/globals.css"] = process.argv.slice(2);
const t0 = performance.now();

// 1) 대상 의존성 트리에서 대상이 쓰는 Tailwind 패키지를 찾는다 (도구가 자기 버전을 쓰지 않음)
const rTarget = createRequire(path.join(root, "package.json"));
// exports 맵이 package.json 경로를 막는 경우가 있어, node_modules를 직접 따라 올라가며 패키지 폴더를 찾는다
function pkgDir(name, fromDir) {
  for (let d = fs.realpathSync(fromDir); ; d = path.dirname(d)) {
    const c = path.join(d, "node_modules", name);
    if (fs.existsSync(path.join(c, "package.json"))) return fs.realpathSync(c);
    if (d === path.dirname(d)) return null;
  }
}
function entryOf(dir, esm) {
  const pj = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
  const e = pj.exports?.["."] ?? pj.exports;
  const pick = (x) => typeof x === "string" ? x : x?.[esm ? "import" : "require"] ? pick(x[esm ? "import" : "require"]) : x?.default ? pick(x.default) : null;
  return path.join(dir, pick(e) ?? pj.main ?? "index.js");
}
function resolveFromTarget(name, esm) {
  for (const via of [null, "@tailwindcss/postcss", "@tailwindcss/vite", "@tailwindcss/turbopack", "@tailwindcss/cli"]) {
    const base = via ? pkgDir(via, root) : root;
    if (!base) continue;
    const d = pkgDir(name, base);
    if (d) return { path: entryOf(d, esm), dir: d, via: via ?? "direct" };
  }
  throw new Error(`대상에서 ${name}을 찾지 못함`);
}
const nodePkg = resolveFromTarget("@tailwindcss/node", true);
const oxidePkg = resolveFromTarget("@tailwindcss/oxide", false);
const twNode = await import(pathToFileURL(nodePkg.path).href);
const { Scanner } = createRequire(oxidePkg.path)(oxidePkg.path);
const twVersion = JSON.parse(fs.readFileSync(path.join(pkgDir("tailwindcss", root), "package.json"), "utf8")).version;

// 2) 진입 CSS 컴파일 · 디자인 시스템 로드
const entry = path.join(root, entryRel);
const css = fs.readFileSync(entry, "utf8");
const deps = [];
const compiler = await twNode.compile(css, { base: path.dirname(entry), from: entry, onDependency: (p) => deps.push(p) });
const ds = await twNode.__unstable__loadDesignSystem(css, { base: path.dirname(entry) });
const t1 = performance.now();

// 3) 토큰 수집: 진입 CSS와 import된 CSS의 :root 사용자 정의 속성 (값 → 이름)
const tokenByValue = new Map();
for (const f of [entry, ...deps.filter((d) => d.endsWith(".css") && !d.includes("node_modules"))]) {
  const src = fs.readFileSync(f, "utf8");
  for (const m of src.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    const v = m[2].trim().toLowerCase();
    if (/^#[0-9a-f]{3,8}$/.test(v) || /^-?\d*\.?\d+(px|rem)$/.test(v)) {
      if (!tokenByValue.has(v)) tokenByValue.set(v, []);
      tokenByValue.get(v).push(m[1]);
    }
  }
}

// 프로젝트가 @theme에 정의한 색 변수
const projectThemeVars = new Set();
for (const f of [entry, ...deps.filter((d) => d.endsWith(".css") && !d.includes("node_modules"))])
  for (const m of fs.readFileSync(f, "utf8").matchAll(/(--color-[\w-]+)\s*:/g)) projectThemeVars.add(m[1]);

// 4) 소스 스캔: 컴파일러가 알려준 소스 범위 (자동 감지면 대상 루트)
const sources = compiler.root === "none" ? compiler.sources
  : [{ base: compiler.root?.base ?? root, pattern: compiler.root?.pattern ?? "**/*", negated: false }, ...compiler.sources];
const scanner = new Scanner({ sources });
const all = scanner.scan();
const files = [...scanner.files.filter((f) => /\.(tsx?|jsx?|mdx?|html)$/.test(f)), ...(process.env.EXTRA ? process.env.EXTRA.split(",") : [])];
const t2 = performance.now();

// 5) 파일별 후보 + 위치 → 유효 클래스만 CSS로 해석 → 임의값 하드코딩 분류
const lineCol = (text, pos) => { const pre = text.slice(0, pos); const l = pre.split("\n"); return [l.length, l.at(-1).length + 1]; };
const findings = [];
let validCount = 0;
for (const file of files) {
  const content = fs.readFileSync(file, "utf8");
  const cands = scanner.getCandidatesWithPositions({ content, extension: path.extname(file).slice(1) });
  const uniq = [...new Set(cands.map((c) => c.candidate))];
  const cssList = ds.candidatesToCss(uniq);
  const cssOf = new Map(uniq.map((c, i) => [c, cssList[i]]));
  for (const { candidate, position } of cands) {
    const out = cssOf.get(candidate);
    if (!out) continue; // Tailwind가 클래스로 인정하지 않는 문자열(일반 단어 등)
    validCount++;
    const parsed = ds.parseCandidate(candidate)[0];
    if (!parsed) continue;
    let raw = null, rule = null;
    if (parsed.kind === "arbitrary") { raw = parsed.value; rule = "arbitrary-property"; }
    else if (parsed.value?.kind === "arbitrary") { raw = parsed.value.value; rule = "arbitrary-value"; }
    else {
      // 이름 값이 프로젝트가 정의하지 않은 테마 변수(기본 팔레트 등)를 가리키는지
      const vars = [...out.matchAll(/var\((--color-[\w-]+)/g)].map((m) => m[1]);
      const foreign = vars.filter((v) => !projectThemeVars.has(v));
      if (foreign.length) { raw = foreign.join(","); rule = "non-project-theme-color"; }
    }
    if (!rule) continue;
    if (/^var\(/.test(raw)) rule += ":var"; // 변수 참조 임의값은 하드코딩 아님(별도 검사)
    const kind = /^#|^rgb|^hsl|^oklch/.test(raw) ? "color" : /^-?\d*\.?\d+(px|rem|em)$/.test(raw) ? "length" : /^-?\d*\.?\d+%$/.test(raw) ? "percent" : "other";
    const sugg = tokenByValue.get(raw.toLowerCase()) ?? [];
    const decls = [...out.replace(/@property[^{]*\{[^}]*\}/g, "").matchAll(/^\s*([\w-]+)\s*:\s*([^;]+);/gm)].map((m) => `${m[1]}: ${m[2].trim()}`);
    const [line, col] = lineCol(content, position);
    findings.push({ file: path.relative(root, file), line, col, candidate, rule, kind, raw, decls, tokenSuggestion: sugg });
  }
}
const t3 = performance.now();

const byKind = findings.reduce((a, f) => ((a[f.rule + "/" + f.kind] = (a[f.rule + "/" + f.kind] ?? 0) + 1), a), {});
console.log(JSON.stringify({
  tailwind: { version: twVersion, resolvedVia: nodePkg.via },
  entry: entryRel, cssDependencies: deps.map((d) => path.relative(root, d)),
  scan: { files: files.length, candidatesRaw: all.length, validClassUses: validCount },
  hardcoded: { total: findings.length, byKind, withTokenSuggestion: findings.filter((f) => f.tokenSuggestion.length).length },
  timingMs: { compile: Math.round(t1 - t0), scan: Math.round(t2 - t1), analyze: Math.round(t3 - t2) },
  all: findings, samples: findings.filter((f) => !f.rule.endsWith(":var")).slice(0, 25), fixture: findings.filter((f) => f.file.includes("fixture")),
}, null, 2));
