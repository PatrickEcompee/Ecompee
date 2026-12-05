import "server-only";

import * as OTPAuth from "otpauth";

const ISSUER = "ECOMPEE";
const DIGITS = 6;
const PERIOD_SECONDS = 30;

export function generateTotpEnrollment(email: string) {
  const totp = new OTPAuth.TOTP({
    issuer: ISSUER,
    label: email,
    algorithm: "SHA1",
    digits: DIGITS,
    period: PERIOD_SECONDS,
    secret: new OTPAuth.Secret(),
  });

  return { secret: totp.secret.base32, otpauthUri: totp.toString() };
}

export function verifyTotp(secret: string, token: string, now = new Date()): number | null {
  if (!/^\d{6}$/.test(token)) return null;

  try {
    const totp = new OTPAuth.TOTP({
      issuer: ISSUER,
      algorithm: "SHA1",
      digits: DIGITS,
      period: PERIOD_SECONDS,
      secret,
    });
    const delta = totp.validate({ token, window: 1, timestamp: now.getTime() });
    if (delta === null) return null;
    return Math.floor(now.getTime() / (PERIOD_SECONDS * 1000)) + delta;
  } catch {
    return null;
  }
}
