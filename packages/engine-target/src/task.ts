import type { Viewport, Mapping } from "@fe-verdict/schema";

/** 보조 서비스 (실행마다 새로 만들고 지움 — S-5) */
export interface ServiceSpec {
  name: string;
  image: string;
  env: Record<string, string>;
}

/** 컨테이너 안 probe에 넘기는 작업 (JSON) */
export interface ProbeTask {
  env: Record<string, string>;
  steps: { name: string; run: string }[];
  start: string;
  port: number;
  style?: { entryCss: string; exclude?: string[] };
  screens: { route: string; viewport: Viewport; mappings: Mapping[] }[];
  locale: string;
  timezoneId: string;
  sourceRevision: string;
  image: string;
}
