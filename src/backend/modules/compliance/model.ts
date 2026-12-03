import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const requirementSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    scope: { type: String, enum: ["company", "worker"], default: "company", required: true },
  },
  { _id: true },
);

const requirementTemplateSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    industry: { type: String, required: true, maxlength: 100 },
    requirements: { type: [requirementSchema], default: [] },
    isStarter: { type: Boolean, default: false, required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);

requirementTemplateSchema.index({ organizationId: 1, industry: 1 }, { unique: true });

export type RequirementTemplateRecord = InferSchemaType<typeof requirementTemplateSchema>;
export const RequirementTemplate =
  (mongoose.models.RequirementTemplate as Model<RequirementTemplateRecord> | undefined) ??
  mongoose.model<RequirementTemplateRecord>("RequirementTemplate", requirementTemplateSchema);
