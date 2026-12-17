import type { Level, StyleGroup } from "@fe-verdict/schema";

/** 계약의 규칙 수준 표기 (ESLint식, configuration.md) */
export type RuleSetting = "error" | "warn" | "off";

export interface LevelConfig {
  /** 규칙 ID 또는 와일드카드(`R-DES-*`) → 수준. 구체적인 패턴이 이김 */
  rules?: Record<string, RuleSetting>;
  /** 스타일 속성군 수준 — 규칙을 가로질러 적용 */
  propertyLevels?: Partial<Record<StyleGroup, RuleSetting | undefined>>;
}

const toLevel = (s: RuleSetting): Level | null => (s === "error" ? "required" : s === "warn" ? "warning" : null);
const specificity = (pattern: string) => (pattern.includes("*") ? pattern.indexOf("*") : Number.MAX_SAFE_INTEGER);
const matches = (pattern: string, id: string) =>
  pattern.includes("*") ? id.startsWith(pattern.slice(0, pattern.indexOf("*"))) : pattern === id;

export interface ResolvedLevel {
  level: Level | null;
  /** 어디서 정해졌는지 (보고 · "기준 완화" 표시용) */
  source: string;
  relaxed: boolean;
}

/** 기본 → rules(가장 구체적인 패턴) → 속성군 순서로 수준을 정한다. null = 끔 */
export function resolveLevel(ruleId: string, def: Level, cfg: LevelConfig, group?: StyleGroup): ResolvedLevel {
  let level: Level | null = def;
  let source = "default";
  const hit = Object.entries(cfg.rules ?? {})
    .filter(([p]) => matches(p, ruleId))
    .sort(([a], [b]) => specificity(b) - specificity(a))[0];
  if (hit) {
    level = toLevel(hit[1]);
    source = `rules["${hit[0]}"]`;
  }
  const pl = group ? cfg.propertyLevels?.[group] : undefined;
  if (pl && level !== null) {
    level = toLevel(pl);
    source = `style.property_levels.${group}`;
  }
  const rank = (l: Level | null) => (l === "required" ? 2 : l === "warning" ? 1 : 0);
  return { level, source, relaxed: rank(level) < rank(def) };
}
