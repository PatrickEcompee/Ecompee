import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const requestItemSchema = new Schema(
  {
    requirementId: { type: Schema.Types.ObjectId, required: true },
    requirementName: { type: String, required: true, trim: true, maxlength: 160 },
    workerId: { type: Schema.Types.ObjectId, ref: "Worker" },
    custom: { type: Boolean, default: false, required: true },
  },
  { _id: true },
);

const documentRequestSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    subcontractorId: { type: Schema.Types.ObjectId, ref: "Subcontractor", required: true },
    items: { type: [requestItemSchema], required: true },
    recipientEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    message: { type: String, trim: true, maxlength: 1000, default: "" },
    status: {
      type: String,
      enum: ["sent", "viewed", "submitted", "revoked"],
      default: "sent",
      required: true,
    },
    tokenHash: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true },
    viewedAt: { type: Date },
    submittedAt: { type: Date },
    revokedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);

documentRequestSchema.index({ tokenHash: 1 }, { unique: true });
documentRequestSchema.index({ organizationId: 1, createdAt: -1 });
documentRequestSchema.index({ organizationId: 1, subcontractorId: 1, status: 1 });

export type DocumentRequestRecord = InferSchemaType<typeof documentRequestSchema>;
export const DocumentRequest =
  (mongoose.models.DocumentRequest as Model<DocumentRequestRecord> | undefined) ??
  mongoose.model<DocumentRequestRecord>("DocumentRequest", documentRequestSchema);
