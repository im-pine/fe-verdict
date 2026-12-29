// 서명 승인 (1차: Ed25519 키 파일, 권한 600 — dev-plan §5.4). 계약 내용 해시에 서명한다.
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { homedir } from "node:os";
import { contentHash } from "@fe-verdict/design-core";

export interface Approval {
  /** 승인한 계약 내용의 해시 (RFC 8785 정규화 JSON의 SHA-256) */
  contentHash: string;
  approver: string;
  approvedAt: string;
  publicKey: string;
  signature: string;
}

export const defaultKeyDir = () => join(homedir(), ".config", "fe-verdict");

/** 서명 키를 읽는다. 없으면 만든다 (개인 키는 권한 600) */
export function loadOrCreateKey(dir = defaultKeyDir()) {
  const keyPath = join(dir, "signing-key.pem");
  if (!existsSync(keyPath)) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const { privateKey } = generateKeyPairSync("ed25519");
    writeFileSync(keyPath, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
  }
  if ((statSync(keyPath).mode & 0o077) !== 0) chmodSync(keyPath, 0o600);
  const privateKey = createPrivateKey(readFileSync(keyPath));
  const publicKey = createPublicKey(privateKey).export({ type: "spki", format: "pem" }).toString();
  return { privateKey, publicKey, keyPath };
}

const message = (a: Omit<Approval, "signature" | "publicKey">) =>
  Buffer.from(`fe-verdict/approval/1\n${a.contentHash}\n${a.approver}\n${a.approvedAt}`);

export function approve(content: unknown, approver: string, now: string, dir?: string): Approval {
  const { privateKey, publicKey } = loadOrCreateKey(dir);
  const base = { contentHash: contentHash(content), approver, approvedAt: now };
  return { ...base, publicKey, signature: sign(null, message(base), privateKey).toString("base64") };
}

/** 승인이 이 내용 · 신뢰하는 공개 키에 대한 유효한 서명인지. 문제가 있으면 이유 목록 */
export function checkApproval(content: unknown, a: Approval | undefined, trustedPublicKeys: string[]): string[] {
  if (!a) return ["계약 승인(서명) 없음"];
  const problems: string[] = [];
  if (a.contentHash !== contentHash(content)) problems.push("승인 후 계약 내용이 바뀜 (내용 해시 불일치)");
  if (!trustedPublicKeys.includes(a.publicKey)) problems.push("신뢰하지 않는 키로 서명됨");
  const ok = verify(null, message(a), createPublicKey(a.publicKey), Buffer.from(a.signature, "base64"));
  if (!ok) problems.push("서명 검증 실패");
  return problems;
}

/** 실행 기록은 추가만 한다 — 같은 경로가 있으면 거부 */
export function writeOnce(path: string, data: string | Uint8Array) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data, { flag: "wx" });
}
