import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const preAuthChallengeSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true, select: false },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    sessionVersion: { type: Number, required: true },
    mfaRequired: { type: Boolean, required: true },
    enrollmentRequired: { type: Boolean, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, required: true, default: 0 },
    consumedAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

preAuthChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
preAuthChallengeSchema.index({ userId: 1, expiresAt: 1 });

export type PreAuthChallengeRecord = InferSchemaType<typeof preAuthChallengeSchema>;
export const PreAuthChallenge =
  (mongoose.models.PreAuthChallenge as Model<PreAuthChallengeRecord> | undefined) ??
  mongoose.model<PreAuthChallengeRecord>("PreAuthChallenge", preAuthChallengeSchema);
