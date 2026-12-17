// 검증 계약 (YAML). 승인(서명) 대상은 파싱한 내용 전체.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parse } from "yaml";
import { z } from "zod";

const setting = z.enum(["error", "warn", "off"]);
const viewport = z.object({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  deviceScaleFactor: z.number().positive().default(1),
});
const mapping = z.object({
  node: z.string().min(1),
  selector: z.string().min(1),
  text: z.string().optional(),
  index: z.number().int().nonnegative().optional(),
});

export const ContractSchema = z
  .object({
    version: z.literal(1),
    target: z.object({
      /** 계약 파일 기준 경로 */
      repo: z.string(),
      revision: z.string().default("HEAD"),
      locale: z.string().default("ko-KR"),
      timezone: z.string().default("Asia/Seoul"),
      runtime: z.object({
        image: z.string(),
        env: z.record(z.string(), z.string()).default({}),
        services: z
          .array(z.object({ name: z.string(), image: z.string(), env: z.record(z.string(), z.string()).default({}) }))
          .default([]),
        steps: z.array(z.object({ name: z.string().regex(/^[\w-]+$/), run: z.string() })),
        start: z.string(),
        port: z.number().int().positive(),
      }),
    }),
    design: z
      .object({
        source: z.object({ adapter: z.literal("psd"), path: z.string() }),
        /** 승인된 원천 파일 해시 — 다르면 입력 무결성 위반 */
        snapshot: z.object({ contentHash: z.string().regex(/^[0-9a-f]{64}$/) }),
        tolerances: z
          .object({
            position: z.number(),
            size: z.number(),
            spacing: z.number(),
            fontSize: z.number(),
            lineHeight: z.number(),
            letterSpacing: z.number(),
            textWidthRatio: z.number(),
            color: z.number(),
            radius: z.number(),
          })
          .partial()
          .default({}),
        screens: z
          .array(
            z.object({ route: z.string().startsWith("/"), viewport, frame: z.string(), mappings: z.array(mapping) }),
          )
          .min(1),
      })
      .optional(),
    style: z
      .object({
        entry_css: z.string(),
        exclude: z.array(z.string()).default([]),
        property_levels: z
          .object({
            color: setting,
            spacing: setting,
            layout_size: setting,
            typography: setting,
            decoration: setting,
            other: setting,
          })
          .partial()
          .default({}),
      })
      .optional(),
    rules: z.record(z.string(), setting).default({}),
  })
  .strict();

export type Contract = z.infer<typeof ContractSchema>;

export interface LoadedContract {
  path: string;
  dir: string;
  /** 서명 대상 (파싱 결과 그대로, 기본값 채우기 전) */
  raw: unknown;
  contract: Contract;
}

export function loadContract(path: string): LoadedContract {
  const abs = resolve(path);
  const raw: unknown = parse(readFileSync(abs, "utf8"));
  const r = ContractSchema.safeParse(raw);
  if (!r.success) throw new Error(`계약 형식 오류:\n${z.prettifyError(r.error)}`);
  return { path: abs, dir: dirname(abs), raw, contract: r.data };
}
