import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const expiryReminderSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    documentId: { type: Schema.Types.ObjectId, ref: "EvidenceDocument", required: true },
    expiryDate: { type: String, required: true },
    stage: { type: Number, enum: [60, 30, 15, 0], required: true },
    recipientUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: ["pending", "sending", "sent", "failed", "cancelled"],
      default: "pending",
      required: true,
    },
    attempts: { type: Number, default: 0, required: true },
    nextAttemptAt: { type: Date, required: true },
    lastError: { type: String, default: "" },
    sentAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

expiryReminderSchema.index(
  { documentId: 1, expiryDate: 1, stage: 1, recipientUserId: 1 },
  { unique: true },
);
expiryReminderSchema.index({ status: 1, nextAttemptAt: 1 });
expiryReminderSchema.index({ organizationId: 1, documentId: 1, createdAt: -1 });

export type ExpiryReminderRecord = InferSchemaType<typeof expiryReminderSchema>;
export const ExpiryReminder =
  (mongoose.models.ExpiryReminder as Model<ExpiryReminderRecord> | undefined) ??
  mongoose.model<ExpiryReminderRecord>("ExpiryReminder", expiryReminderSchema);
