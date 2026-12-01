import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    verificationLoginHash: { type: String, select: false },
    verificationLoginExpiresAt: { type: Date, select: false },
    sessionVersion: { type: Number, required: true, default: 0, min: 0 },
    status: { type: String, enum: ["active", "disabled"], default: "active", required: true },
    platformRole: {
      type: String,
      enum: ["platform_super_admin", null],
      default: null,
    },
  },
  { timestamps: true, versionKey: false },
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index(
  { platformRole: 1 },
  {
    unique: true,
    partialFilterExpression: { platformRole: "platform_super_admin" },
  },
);

export type UserRecord = InferSchemaType<typeof userSchema>;
export const User =
  (mongoose.models.User as Model<UserRecord> | undefined) ??
  mongoose.model<UserRecord>("User", userSchema);
