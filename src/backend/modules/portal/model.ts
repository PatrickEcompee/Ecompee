import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const portalAccessSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    subcontractorId: { type: Schema.Types.ObjectId, ref: "Subcontractor", required: true },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    status: { type: String, enum: ["invited", "active", "disabled"], required: true },
    tokenHash: { type: String, select: false },
    expiresAt: { type: Date },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);

portalAccessSchema.index({ organizationId: 1, subcontractorId: 1 }, { unique: true });
portalAccessSchema.index(
  { tokenHash: 1 },
  { unique: true, partialFilterExpression: { tokenHash: { $exists: true } } },
);
portalAccessSchema.index({ userId: 1, status: 1 });

export type PortalAccessRecord = InferSchemaType<typeof portalAccessSchema>;
export const PortalAccess =
  (mongoose.models.PortalAccess as Model<PortalAccessRecord> | undefined) ??
  mongoose.model<PortalAccessRecord>("PortalAccess", portalAccessSchema);
