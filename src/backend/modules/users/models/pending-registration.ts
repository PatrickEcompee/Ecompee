import "server-only";
import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const pendingRegistrationSchema = new Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    name: { type: String, required: true, maxlength: 120 },
    company: { type: String, required: true, maxlength: 160 },
    userId: { type: Schema.Types.ObjectId },
    organizationId: { type: Schema.Types.ObjectId },
    passwordHash: { type: String, required: true, select: false },
    codeHash: { type: String, required: true, select: false },
    verificationSessionHash: { type: String, select: false },
    codeExpiresAt: { type: Date },
    lastCodeSentAt: { type: Date },
    resendAttempts: { type: Number, default: 0 },
    resendWindowStartedAt: { type: Date },
    loginAttempts: { type: Number, default: 0 },
    loginWindowStartedAt: { type: Date },
    attempts: { type: Number, default: 0, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
);

pendingRegistrationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
type PendingRegistrationRecord = InferSchemaType<typeof pendingRegistrationSchema>;
export const PendingRegistration =
  (mongoose.models.PendingRegistration as Model<PendingRegistrationRecord> | undefined) ??
  mongoose.model<PendingRegistrationRecord>("PendingRegistration", pendingRegistrationSchema);
