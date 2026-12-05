import "server-only";

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const CODE_COUNT = 10;

function normalizeCode(code: string) {
  return code.replace(/[\s-]/g, "").toUpperCase();
}

function hashRecoveryCode(code: string, salt: Buffer) {
  return scryptSync(normalizeCode(code), salt, 32).toString("hex");
}

export function createRecoveryCodes() {
  const codes: string[] = [];
  const hashes: string[] = [];

  for (let index = 0; index < CODE_COUNT; index += 1) {
    const code = randomBytes(10)
      .toString("hex")
      .toUpperCase()
      .match(/.{1,5}/g)!
      .join("-");
    const salt = randomBytes(16);
    codes.push(code);
    hashes.push(`${salt.toString("hex")}:${hashRecoveryCode(code, salt)}`);
  }

  return { codes, hashes };
}

export function verifyRecoveryCode(code: string, storedHashes: string[]) {
  const normalizedCode = normalizeCode(code);
  if (!normalizedCode) return null;

  for (const storedHash of storedHashes) {
    const [saltHex, expectedHex, extra] = storedHash.split(":");
    if (!saltHex || !expectedHex || extra !== undefined || !/^[a-f0-9]{32}$/.test(saltHex)) {
      continue;
    }
    const expected = Buffer.from(expectedHex, "hex");
    if (expected.length !== 32) continue;
    const actual = Buffer.from(
      hashRecoveryCode(normalizedCode, Buffer.from(saltHex, "hex")),
      "hex",
    );
    if (timingSafeEqual(actual, expected)) return storedHash;
  }

  return null;
}
