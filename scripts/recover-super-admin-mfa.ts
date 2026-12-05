import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { config as loadDotEnv } from "dotenv";
import mongoose from "mongoose";
import { connectDatabase } from "../src/backend/database/mongoose";
import { getDatabaseEnv } from "../src/config/env";
import { SecurityAuditEvent } from "../src/backend/modules/security/models/security-audit-event";
import { User } from "../src/backend/modules/users/models/user";

loadDotEnv({ path: resolve(process.cwd(), ".env.local") });

function databaseName(uri: string) {
  try {
    return decodeURIComponent(new URL(uri).pathname.replace(/^\//, ""));
  } catch {
    throw new Error("The configured MongoDB URI is invalid.");
  }
}

async function main() {
  if (!stdin.isTTY) throw new Error("Run this recovery command in an interactive terminal.");
  const prompt = createInterface({ input: stdin, output: stdout });
  const targetEmail = (await prompt.question("Locked-out Super Admin email: "))
    .trim()
    .toLowerCase();
  const operator = (await prompt.question("Primary operations operator identity: ")).trim();
  const approver = (await prompt.question("Second approver identity: ")).trim();
  const reference = (await prompt.question("Identity-check case/reference: ")).trim();
  const reason = (await prompt.question("Reason for break-glass recovery: ")).trim();
  const expectedEnvironment = (
    await prompt.question("Confirm configured NODE_ENV (development/test/production): ")
  ).trim();
  const expectedDatabase = (
    await prompt.question("Confirm intended MongoDB database name: ")
  ).trim();
  prompt.close();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail))
    throw new Error("Enter a valid Super Admin email.");
  if (
    operator.length < 3 ||
    approver.length < 3 ||
    operator.toLowerCase() === approver.toLowerCase()
  ) {
    throw new Error("Two distinct operations identities are required.");
  }
  if (reference.length < 4 || reason.length < 10)
    throw new Error("An identity-check reference and reason are required.");

  const env = getDatabaseEnv();
  if (!env.MONGODB_URI) throw new Error("MongoDB is not configured.");
  if ((process.env.NODE_ENV ?? "development") !== expectedEnvironment) {
    throw new Error("The confirmed environment does not match the configured environment.");
  }
  if (databaseName(env.MONGODB_URI) !== expectedDatabase) {
    throw new Error("The confirmed database name does not match the configured database.");
  }
  const confirmation = createInterface({ input: stdin, output: stdout });
  const answer = await confirmation.question(
    "This clears Super Admin MFA and requires reenrollment. Type RESET SUPER ADMIN MFA to continue: ",
  );
  confirmation.close();
  if (answer !== "RESET SUPER ADMIN MFA") {
    console.log("Recovery cancelled.");
    return;
  }

  try {
    await connectDatabase();
    const target = await User.findOne({
      email: targetEmail,
      status: "active",
      platformRole: "platform_super_admin",
    })
      .select("_id mfaEnabledAt mfaEnrollmentRequired")
      .exec();
    if (!target || (!target.mfaEnabledAt && !target.mfaEnrollmentRequired)) {
      throw new Error("No resettable active Super Admin MFA state was found.");
    }

    const correlationId = randomUUID();
    const auditDetails = {
      actorType: "operations" as const,
      operatorIdentity: operator,
      secondApproverIdentity: approver,
      targetUserId: target._id,
      action: "mfa.super_admin_break_glass_authorized",
      reason,
      verificationReference: reference,
      correlationId,
    };
    await SecurityAuditEvent.create(auditDetails);
    const result = await User.updateOne(
      {
        _id: target._id,
        status: "active",
        platformRole: "platform_super_admin",
        $or: [{ mfaEnabledAt: { $exists: true } }, { mfaEnrollmentRequired: true }],
      },
      {
        $unset: {
          mfaSecret: 1,
          mfaEnabledAt: 1,
          mfaLastTotpCounter: 1,
          mfaPendingSecret: 1,
          mfaPendingExpiresAt: 1,
          mfaRecoveryCodeHashes: 1,
        },
        $set: { mfaEnrollmentRequired: true },
        $inc: { sessionVersion: 1 },
      },
    );
    if (result.modifiedCount !== 1)
      throw new Error("The Super Admin state changed before recovery completed.");
    await SecurityAuditEvent.create({
      ...auditDetails,
      action: "mfa.super_admin_break_glass_completed",
    });
    console.log(
      "Super Admin MFA was reset. The account must enroll a new authenticator before using the workspace.",
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "MFA recovery failed.");
  process.exitCode = 1;
});
