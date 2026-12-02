import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const evidenceMetadataSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    ownerType: { type: String, enum: ["company", "worker"], required: true },
    subcontractorId: { type: Schema.Types.ObjectId, ref: "Subcontractor", required: true },
    workerId: { type: Schema.Types.ObjectId, ref: "Worker" },
    requirementId: { type: Schema.Types.ObjectId, required: true },
    requirementName: { type: String, required: true, trim: true, maxlength: 160 },
    requirementType: {
      type: String,
      enum: ["Insurance", "Training", "Qualification", "Other record"],
      required: true,
    },
    issuer: { type: String, trim: true, maxlength: 160, default: "" },
    certificateNumber: { type: String, trim: true, maxlength: 120, default: "" },
    issueDate: { type: String, default: "" },
    expiryDate: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);

evidenceMetadataSchema.index({ organizationId: 1, subcontractorId: 1, ownerType: 1 });
evidenceMetadataSchema.index({ organizationId: 1, workerId: 1, ownerType: 1 });

export type EvidenceMetadataRecord = InferSchemaType<typeof evidenceMetadataSchema>;
export const EvidenceMetadata =
  (mongoose.models.EvidenceMetadata as Model<EvidenceMetadataRecord> | undefined) ??
  mongoose.model<EvidenceMetadataRecord>("EvidenceMetadata", evidenceMetadataSchema);
