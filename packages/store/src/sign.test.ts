import { mkdtempSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { approve, checkApproval, loadOrCreateKey, writeOnce } from "./sign.js";

const dir = mkdtempSync(join(tmpdir(), "fv-key-"));
const contract = { version: 1, rules: { "R-DES-*": "error" } };

describe("서명 승인", () => {
  it("키 파일은 권한 600으로 만든다", () => {
    const { keyPath } = loadOrCreateKey(dir);
    expect(statSync(keyPath).mode & 0o777).toBe(0o600);
  });
  it("승인한 내용 그대로면 유효", () => {
    const a = approve(contract, "user", "2026-12-17T00:00:00Z", dir);
    expect(checkApproval({ rules: { "R-DES-*": "error" }, version: 1 }, a, [a.publicKey])).toEqual([]);
  });
  it("내용 변경 · 서명 없음 · 신뢰 안 한 키 · 위조 → 거부", () => {
    const a = approve(contract, "user", "2026-12-17T00:00:00Z", dir);
    expect(checkApproval({ ...contract, rules: { "R-DES-*": "warn" } }, a, [a.publicKey])).toContain(
      "승인 후 계약 내용이 바뀜 (내용 해시 불일치)",
    );
    expect(checkApproval(contract, undefined, [])).toEqual(["계약 승인(서명) 없음"]);
    expect(checkApproval(contract, a, [])).toEqual(["신뢰하지 않는 키로 서명됨"]);
    expect(checkApproval(contract, { ...a, approver: "agent" }, [a.publicKey])).toEqual(["서명 검증 실패"]);
  });
  it("실행 기록은 덮어쓰지 않는다", () => {
    const p = join(dir, "run", "r.json");
    writeOnce(p, "1");
    expect(() => writeOnce(p, "2")).toThrow();
  });
});
