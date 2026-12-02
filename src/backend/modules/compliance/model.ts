import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const requirementSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    type: {
      type: String,
      enum: ["Insurance", "Training", "Qualification", "Other record"],
      required: true,
    },
    scope: { type: String, enum: ["company", "worker"], default: "company", required: true },
    noExpiry: { type: Boolean, default: false, required: true },
    renewalMonths: { type: Number, min: 1, max: 120 },
  },
  { _id: true },
);

const requirementTemplateSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    trade: { type: String, required: true, trim: true, maxlength: 80 },
    normalizedTrade: { type: String, required: true, trim: true },
    requirements: { type: [requirementSchema], default: [] },
    isStarter: { type: Boolean, default: false, required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);

requirementTemplateSchema.index({ organizationId: 1, normalizedTrade: 1 }, { unique: true });
requirementTemplateSchema.index({ organizationId: 1, trade: 1 });

export type RequirementTemplateRecord = InferSchemaType<typeof requirementTemplateSchema>;
export const RequirementTemplate =
  (mongoose.models.RequirementTemplate as Model<RequirementTemplateRecord> | undefined) ??
  mongoose.model<RequirementTemplateRecord>("RequirementTemplate", requirementTemplateSchema);
