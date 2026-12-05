import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const authRateLimitSchema = new Schema(
  {
    accountKey: { type: String, required: true, unique: true },
    failures: { type: [Date], default: [] },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
);

authRateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type AuthRateLimitRecord = InferSchemaType<typeof authRateLimitSchema>;
export const AuthRateLimit =
  (mongoose.models.AuthRateLimit as Model<AuthRateLimitRecord> | undefined) ??
  mongoose.model<AuthRateLimitRecord>("AuthRateLimit", authRateLimitSchema);
