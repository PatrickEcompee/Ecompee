import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { hashActionToken } from "@/backend/auth/action-token";

const actionTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    purpose: { type: String, enum: ["verify_email", "reset_password"], required: true },
    tokenHash: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
);

actionTokenSchema.index({ tokenHash: 1 }, { unique: true });
actionTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
actionTokenSchema.index({ userId: 1, purpose: 1 });

type ActionTokenRecord = InferSchemaType<typeof actionTokenSchema>;
export const ActionToken =
  (mongoose.models.ActionToken as Model<ActionTokenRecord> | undefined) ??
  mongoose.model<ActionTokenRecord>("ActionToken", actionTokenSchema);

/** A token is consumed atomically and cannot be reused; TTL cleanup is not relied on for expiry. */
export async function consumeActionToken(
  token: string,
  purpose: "verify_email" | "reset_password",
) {
  const tokenHash = hashActionToken(token);
  if (!tokenHash) return null;
  return ActionToken.findOneAndDelete({ tokenHash, purpose, expiresAt: { $gt: new Date() } })
    .select("userId")
    .lean()
    .exec();
}
