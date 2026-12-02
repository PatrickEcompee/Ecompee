import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const subcontractorSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    normalizedName: { type: String, required: true, trim: true },
    trade: { type: String, required: true, trim: true, maxlength: 80 },
    contact: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 40, default: "" },
    address: { type: String, trim: true, maxlength: 500, default: "" },
    notes: { type: String, trim: true, maxlength: 2000, default: "" },
    status: { type: String, enum: ["active", "archived"], default: "active", required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);

subcontractorSchema.index({ organizationId: 1, normalizedName: 1 }, { unique: true });
subcontractorSchema.index({ organizationId: 1, status: 1, name: 1 });

export type SubcontractorRecord = InferSchemaType<typeof subcontractorSchema>;
export const Subcontractor =
  (mongoose.models.Subcontractor as Model<SubcontractorRecord> | undefined) ??
  mongoose.model<SubcontractorRecord>("Subcontractor", subcontractorSchema);
