import "server-only";

import { createHash, randomBytes } from "node:crypto";

/** Raw action tokens are sent to the intended user; only their hashes are persisted. */
export function createActionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashActionToken(token: string): string | null {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  return createHash("sha256").update(token, "utf8").digest("hex");
}
