import "server-only";

import { connectDatabase } from "@/backend/database/mongoose";
import { sendTransactionalEmail } from "@/backend/integrations/email/mailer";
import { createPasswordResetEmailTemplate } from "@/backend/integrations/email/transactional-templates";
import { ActionToken } from "@/backend/modules/users/models/action-token";
import { User } from "@/backend/modules/users/models/user";
import { hashPassword } from "@/backend/security/passwords";
import { getServerEnv } from "@/config/env";
import { createActionToken, hashActionToken } from "@/backend/auth/action-token";

export async function requestPasswordReset(email: string): Promise<void> {
  const env = getServerEnv();
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASSWORD || !env.SMTP_FROM_EMAIL)
    throw new Error("Email is not configured.");
  const base = new URL(env.APP_URL);
  if (env.NODE_ENV === "production" && base.protocol !== "https:")
    throw new Error("HTTPS application URL required.");
  await connectDatabase();
  const user = await User.findOne({ email, status: "active" }).select("_id").lean().exec();
  if (!user) return;
  const token = createActionToken();
  const tokenHash = hashActionToken(token);
  if (!tokenHash) throw new Error("Unable to create token.");
  await ActionToken.deleteMany({ userId: user._id, purpose: "reset_password" });
  await ActionToken.create({
    userId: user._id,
    purpose: "reset_password",
    tokenHash,
    expiresAt: new Date(Date.now() + 30 * 60_000),
  });
  const link = new URL("/reset-password", base);
  link.searchParams.set("token", token);
  try {
    const emailContent = createPasswordResetEmailTemplate(link.toString());
    await sendTransactionalEmail({
      to: email,
      subject: "Reset your ECOMPEE password",
      ...emailContent,
    });
  } catch (error) {
    await ActionToken.deleteOne({ tokenHash });
    throw error;
  }
}

export async function resetPassword(token: string, password: string): Promise<boolean> {
  const tokenHash = hashActionToken(token);
  if (!tokenHash) return false;
  const passwordHash = await hashPassword(password);
  const mongoose = await connectDatabase();
  const session = await mongoose.startSession();
  let changed = false;
  try {
    await session.withTransaction(async () => {
      changed = false;
      const action = await ActionToken.findOneAndDelete(
        { tokenHash, purpose: "reset_password", expiresAt: { $gt: new Date() } },
        { session },
      )
        .lean()
        .exec();
      if (!action) return;
      const result = await User.updateOne(
        { _id: action.userId, status: "active" },
        { $set: { passwordHash }, $inc: { sessionVersion: 1 } },
        { session },
      );
      if (result.matchedCount !== 1) throw new Error("Account is unavailable.");
      await ActionToken.deleteMany(
        { userId: action.userId, purpose: "reset_password" },
        { session },
      );
      changed = true;
    });
    return changed;
  } finally {
    await session.endSession();
  }
}
