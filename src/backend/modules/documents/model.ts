import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const reviewEventSchema = new Schema(
  {
    action: { type: String, enum: ["accepted", "rejected", "metadata_updated"], required: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    byPortal: { type: Boolean, default: false },
    reason: { type: String, trim: true, maxlength: 500, default: "" },
    note: { type: String, trim: true, maxlength: 500, default: "" },
    expiryDate: { type: String, default: "" },
    noExpiry: { type: Boolean, default: false },
    at: { type: Date, required: true },
  },
  { _id: false },
);

const evidenceDocumentSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    requestId: { type: Schema.Types.ObjectId, ref: "DocumentRequest", required: true },
    requestItemId: { type: Schema.Types.ObjectId, required: true },
    ownerType: { type: String, enum: ["company", "worker"], required: true },
    subcontractorId: { type: Schema.Types.ObjectId, ref: "Subcontractor", required: true },
    workerId: { type: Schema.Types.ObjectId, ref: "Worker" },
    requirementId: { type: Schema.Types.ObjectId, required: true },
    requirementName: { type: String, required: true, trim: true, maxlength: 160 },
    fileName: { type: String, required: true, trim: true, maxlength: 200 },
    contentType: {
      type: String,
      enum: ["application/pdf", "image/jpeg", "image/png"],
      required: true,
    },
    size: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ["uploading", "upload_failed", "awaiting_review", "accepted", "rejected"],
      default: "uploading",
      required: true,
    },
    scanStatus: {
      type: String,
      enum: ["not_scanned", "clean", "infected"],
      default: "not_scanned",
      required: true,
    },
    uploadedAt: { type: Date },
    issuer: { type: String, trim: true, maxlength: 160, default: "" },
    certificateNumber: { type: String, trim: true, maxlength: 120, default: "" },
    issueDate: { type: String, default: "" },
    expiryDate: { type: String, default: "" },
    noExpiry: { type: Boolean, default: false, required: true },
    rejectionReason: { type: String, trim: true, maxlength: 500, default: "" },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: { type: Date },
    reviewedByPortal: { type: Boolean, default: false },
    reviewHistory: { type: [reviewEventSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

evidenceDocumentSchema.index({ organizationId: 1, requestId: 1, requirementId: 1, createdAt: -1 });
evidenceDocumentSchema.index({ organizationId: 1, status: 1, createdAt: -1 });
evidenceDocumentSchema.index({ organizationId: 1, subcontractorId: 1, requirementId: 1 });

export type EvidenceDocumentRecord = InferSchemaType<typeof evidenceDocumentSchema>;
export const EvidenceDocument =
  (mongoose.models.EvidenceDocument as Model<EvidenceDocumentRecord> | undefined) ??
  mongoose.model<EvidenceDocumentRecord>("EvidenceDocument", evidenceDocumentSchema);
