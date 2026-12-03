import "server-only";

import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { Types } from "mongoose";
import { connectDatabase } from "@/backend/database/mongoose";
import { sendTransactionalEmail } from "@/backend/integrations/email/mailer";
import { createVerificationEmailTemplate } from "@/backend/integrations/email/transactional-templates";
import { Organization } from "@/backend/modules/organizations/models/organization";
import { OrganizationMembership } from "@/backend/modules/organizations/models/membership";
import { PendingRegistration } from "@/backend/modules/users/models/pending-registration";
import { User } from "@/backend/modules/users/models/user";
import { hashPassword, verifyPassword } from "@/backend/security/passwords";
import { getServerEnv } from "@/config/env";
import { credentialsSchema, registrationSchema } from "@/shared/validations/auth";

const CODE_LIFETIME = 15 * 60_000;
const PENDING_LIFETIME = 7 * 24 * 60 * 60_000;
const RATE_WINDOW = 60 * 60_000;
export const VERIFICATION_COOKIE = "ecompee_verification";
export const VERIFICATION_LOGIN_COOKIE = "ecompee_verified_login";
export const VERIFICATION_SESSION_SECONDS = 7 * 24 * 60 * 60;

export class VerificationResendLimitError extends Error {
  constructor(public readonly retryAfterSeconds: number) {
    super("Verification resend limit reached.");
  }
}

export class VerificationEmailError extends Error {
  constructor() {
    super("Verification email is unavailable.");
  }
}

export class RegistrationProvisioningError extends Error {
  constructor(
    public readonly reason:
      | "missing_identifiers"
      | "user_not_found"
      | "user_write"
      | "organization_write"
      | "membership_write"
      | "finalize_write",
    options?: ErrorOptions,
  ) {
    super("Registration provisioning failed.");
    this.name = "RegistrationProvisioningError";
    if (options) this.cause = options.cause;
  }
}

function verificationDigest(email: string, code: string): string {
  const secret = getServerEnv().AUTH_SECRET;
  if (!secret) throw new Error("Authentication is not configured.");
  return createHmac("sha256", secret).update(`verify:${email}:${code}`).digest("hex");
}
function sessionDigest(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
function requireEmailConfiguration() {
  const env = getServerEnv();
  if (
    !env.AUTH_SECRET ||
    !env.SMTP_HOST ||
    !env.SMTP_USER ||
    !env.SMTP_PASSWORD ||
    !env.SMTP_FROM_EMAIL
  ) {
    throw new VerificationEmailError();
  }
}
async function deliverCode(email: string, code: string) {
  try {
    const emailContent = createVerificationEmailTemplate(code);
    await sendTransactionalEmail({
      to: email,
      subject: "Verify your ECOMPEE email",
      ...emailContent,
    });
  } catch {
    throw new VerificationEmailError();
  }
}

/** A pending registration is unusable until its email is verified. */
export async function beginRegistration(input: unknown): Promise<string | null> {
  const { name, company, email, password } = registrationSchema.parse(input);
  requireEmailConfiguration();
  await connectDatabase();
  if (await User.exists({ email })) return null;
  const now = new Date();
  if (await PendingRegistration.exists({ email, expiresAt: { $gt: now } })) return null;
  await PendingRegistration.deleteOne({ email, expiresAt: { $lte: now } });
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const token = randomBytes(32).toString("base64url");
  const codeHash = verificationDigest(email, code);
  try {
    await PendingRegistration.create({
      email,
      name,
      company,
      userId: new Types.ObjectId(),
      organizationId: new Types.ObjectId(),
      passwordHash: await hashPassword(password),
      codeHash,
      verificationSessionHash: sessionDigest(token),
      codeExpiresAt: new Date(Date.now() + CODE_LIFETIME),
      expiresAt: new Date(Date.now() + PENDING_LIFETIME),
      lastCodeSentAt: now,
      resendWindowStartedAt: now,
      resendAttempts: 1,
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000)
      return null;
    throw error;
  }
  try {
    await deliverCode(email, code);
  } catch (error) {
    await PendingRegistration.deleteOne({ email, codeHash });
    throw error;
  }
  return token;
}

/** Reissue only after the pending account's password is verified. */
export async function resumePendingRegistration(input: unknown): Promise<string | null> {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) return null;
  await connectDatabase();
  const { email, password } = parsed.data;
  const now = new Date();
  const windowStart = new Date(Date.now() - RATE_WINDOW);
  await PendingRegistration.updateOne(
    {
      email,
      $or: [
        { loginWindowStartedAt: { $lte: windowStart } },
        { loginWindowStartedAt: { $exists: false } },
      ],
    },
    { $set: { loginAttempts: 0, loginWindowStartedAt: now } },
  );
  const pending = await PendingRegistration.findOneAndUpdate(
    {
      email,
      expiresAt: { $gt: now },
      $or: [{ loginAttempts: { $lt: 10 } }, { loginAttempts: { $exists: false } }],
    },
    { $inc: { loginAttempts: 1 } },
    { returnDocument: "after" },
  )
    .select("+passwordHash")
    .lean()
    .exec();
  if (!pending || !(await verifyPassword(password, pending.passwordHash))) return null;

  requireEmailConfiguration();
  return issueVerificationCode(pending._id, email);
}

async function issueVerificationCode(
  id: Types.ObjectId,
  email: string,
  currentSessionHash?: string,
): Promise<string> {
  const now = new Date();
  const windowStart = new Date(Date.now() - RATE_WINDOW);
  await PendingRegistration.updateOne(
    {
      _id: id,
      $or: [
        { resendWindowStartedAt: { $lte: windowStart } },
        { resendWindowStartedAt: { $exists: false } },
      ],
    },
    { $set: { resendAttempts: 0, resendWindowStartedAt: now } },
  );
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const token = randomBytes(32).toString("base64url");
  const codeHash = verificationDigest(email, code);
  const updated = await PendingRegistration.findOneAndUpdate(
    {
      _id: id,
      ...(currentSessionHash ? { verificationSessionHash: currentSessionHash } : {}),
      expiresAt: { $gt: now },
      resendAttempts: { $lt: 5 },
      $or: [
        { lastCodeSentAt: { $lte: new Date(Date.now() - 60_000) } },
        { lastCodeSentAt: { $exists: false } },
      ],
    },
    {
      $set: {
        codeHash,
        verificationSessionHash: sessionDigest(token),
        codeExpiresAt: new Date(Date.now() + CODE_LIFETIME),
        expiresAt: new Date(Date.now() + PENDING_LIFETIME),
        lastCodeSentAt: now,
        attempts: 0,
      },
      $inc: { resendAttempts: 1 },
    },
    { returnDocument: "before" },
  )
    .select("+codeHash +verificationSessionHash")
    .lean()
    .exec();
  if (!updated) {
    const current = await PendingRegistration.findOne({
      _id: id,
      ...(currentSessionHash ? { verificationSessionHash: currentSessionHash } : {}),
      expiresAt: { $gt: now },
    })
      .lean()
      .exec();
    if (!current) throw new Error("Verification session is no longer available.");
    const cooldownUntil = (current.lastCodeSentAt?.getTime() ?? 0) + 60_000;
    const limitUntil =
      (current.resendAttempts ?? 0) >= 5
        ? (current.resendWindowStartedAt?.getTime() ?? now.getTime()) + RATE_WINDOW
        : 0;
    const retryAfter = Math.max(cooldownUntil, limitUntil);
    if (retryAfter > Date.now())
      throw new VerificationResendLimitError(Math.ceil((retryAfter - Date.now()) / 1000));
    throw new Error("Verification session is temporarily unavailable.");
  }
  try {
    await deliverCode(email, code);
  } catch (error) {
    // Restore the previous challenge only if another request has not replaced it.
    const set: Record<string, unknown> = {
      codeHash: updated.codeHash,
      attempts: updated.attempts,
      expiresAt: updated.expiresAt,
      resendAttempts: updated.resendAttempts,
    };
    const unset: Record<string, 1> = {};
    for (const key of ["verificationSessionHash", "codeExpiresAt", "lastCodeSentAt"] as const) {
      if (updated[key] != null) set[key] = updated[key];
      else unset[key] = 1;
    }
    await PendingRegistration.updateOne(
      { _id: id, verificationSessionHash: sessionDigest(token) },
      { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
    );
    throw error;
  }
  return token;
}

export async function resendVerificationForSession(token: string): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  requireEmailConfiguration();
  await connectDatabase();
  const tokenHash = sessionDigest(token);
  const pending = await PendingRegistration.findOne({
    verificationSessionHash: tokenHash,
    expiresAt: { $gt: new Date() },
  })
    .lean()
    .exec();
  if (!pending) return null;
  return issueVerificationCode(pending._id, pending.email, tokenHash);
}

/** Account provisioning uses stable IDs so retries can finish partial writes without transactions. */
export async function verifyRegistration(
  token: string,
  code: string,
): Promise<
  | { status: "verified"; loginToken: string }
  | { status: "session_expired" | "code_expired" | "attempt_limit" | "incorrect_code" }
> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || !/^\d{6}$/.test(code))
    return { status: "session_expired" };
  await connectDatabase();
  const pending = await PendingRegistration.findOneAndUpdate(
    {
      verificationSessionHash: sessionDigest(token),
      codeExpiresAt: { $gt: new Date() },
      expiresAt: { $gt: new Date() },
      attempts: { $lt: 5 },
    },
    { $inc: { attempts: 1 } },
    { returnDocument: "after" },
  )
    .select("+codeHash +passwordHash")
    .lean()
    .exec();
  if (!pending) {
    const current = await PendingRegistration.findOne({
      verificationSessionHash: sessionDigest(token),
      expiresAt: { $gt: new Date() },
    })
      .select("codeExpiresAt attempts")
      .lean()
      .exec();
    if (!current) return { status: "session_expired" };
    if (!current.codeExpiresAt || current.codeExpiresAt <= new Date())
      return { status: "code_expired" };
    if ((current.attempts ?? 0) >= 5) return { status: "attempt_limit" };
    return { status: "session_expired" };
  }
  const expected = Buffer.from(pending.codeHash, "hex");
  const received = Buffer.from(verificationDigest(pending.email, code), "hex");
  if (expected.length !== received.length || !timingSafeEqual(expected, received))
    return { status: "incorrect_code" };
  await PendingRegistration.updateOne(
    { _id: pending._id, codeHash: pending.codeHash },
    { $inc: { attempts: -1 } },
  ).exec();
  const { userId, organizationId } = await ensureProvisioningIds(pending);
  try {
    await upsertRegistrationUser(pending, userId);
  } catch (cause) {
    throw new RegistrationProvisioningError("user_write", { cause });
  }
  try {
    await upsertRegistrationOrganization(pending, organizationId, userId);
  } catch (cause) {
    throw new RegistrationProvisioningError("organization_write", { cause });
  }
  try {
    await upsertRegistrationMembership(userId, organizationId);
  } catch (cause) {
    throw new RegistrationProvisioningError("membership_write", { cause });
  }

  const loginToken = randomBytes(32).toString("base64url");
  const updatedUser = await User.updateOne(
    { _id: userId, email: pending.email, status: "active" },
    {
      $set: {
        verificationLoginHash: sessionDigest(loginToken),
        verificationLoginExpiresAt: new Date(Date.now() + 60_000),
      },
    },
  ).exec();
  if (updatedUser.matchedCount !== 1) throw new RegistrationProvisioningError("user_not_found");
  try {
    await PendingRegistration.deleteOne({ _id: pending._id }).exec();
  } catch (cause) {
    throw new RegistrationProvisioningError("finalize_write", { cause });
  }
  return { status: "verified", loginToken };
}

async function ensureProvisioningIds(pending: {
  _id: Types.ObjectId;
  userId?: Types.ObjectId | null;
  organizationId?: Types.ObjectId | null;
}): Promise<{ userId: Types.ObjectId; organizationId: Types.ObjectId }> {
  if (pending.userId && pending.organizationId) {
    return { userId: pending.userId, organizationId: pending.organizationId };
  }
  if (!pending.userId) {
    await PendingRegistration.collection.updateOne(
      { _id: pending._id, $or: [{ userId: { $exists: false } }, { userId: null }] },
      { $set: { userId: new Types.ObjectId() } },
    );
  }
  if (!pending.organizationId) {
    await PendingRegistration.collection.updateOne(
      { _id: pending._id, $or: [{ organizationId: { $exists: false } }, { organizationId: null }] },
      { $set: { organizationId: new Types.ObjectId() } },
    );
  }
  const ids = await PendingRegistration.collection.findOne(
    { _id: pending._id },
    { projection: { userId: 1, organizationId: 1 } },
  );
  if (!ids?.userId || !ids.organizationId)
    throw new RegistrationProvisioningError("missing_identifiers");
  return { userId: ids.userId, organizationId: ids.organizationId };
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

async function upsertOrConfirm(
  upsert: () => Promise<unknown>,
  exists: () => Promise<unknown>,
): Promise<void> {
  try {
    await upsert();
  } catch (error) {
    if (!isDuplicateKeyError(error) || !(await exists())) throw error;
  }
}

async function upsertRegistrationUser(
  pending: { name: string; email: string; passwordHash: string },
  userId: Types.ObjectId,
): Promise<void> {
  await upsertOrConfirm(
    () =>
      User.updateOne(
        { _id: userId, email: pending.email },
        {
          $setOnInsert: {
            _id: userId,
            name: pending.name,
            email: pending.email,
            passwordHash: pending.passwordHash,
            status: "active",
            sessionVersion: 0,
            platformRole: null,
          },
        },
        { upsert: true },
      ).exec(),
    () => User.exists({ _id: userId, email: pending.email }),
  );
}

async function upsertRegistrationOrganization(
  pending: { company: string },
  organizationId: Types.ObjectId,
  ownerUserId: Types.ObjectId,
): Promise<void> {
  await upsertOrConfirm(
    () =>
      Organization.updateOne(
        { _id: organizationId },
        {
          $setOnInsert: {
            _id: organizationId,
            name: pending.company,
            ownerUserId,
            status: "active",
          },
        },
        { upsert: true },
      ).exec(),
    () => Organization.exists({ _id: organizationId }),
  );
}

async function upsertRegistrationMembership(
  userId: Types.ObjectId,
  organizationId: Types.ObjectId,
): Promise<void> {
  await upsertOrConfirm(
    () =>
      OrganizationMembership.updateOne(
        { organizationId, userId },
        { $setOnInsert: { organizationId, userId, role: "contractor_admin", status: "active" } },
        { upsert: true },
      ).exec(),
    () => OrganizationMembership.exists({ organizationId, userId }),
  );
}
