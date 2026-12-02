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
    noExpiry: { type: Boolean, required: true },
    renewalMonths: { type: Number, min: 1, max: 120 },
  },
  { _id: true },
);

const platformRequirementTemplateSchema = new Schema(
  {
    trade: { type: String, required: true, trim: true, maxlength: 80 },
    normalizedTrade: { type: String, required: true, trim: true },
    requirements: { type: [requirementSchema], default: [] },
    active: { type: Boolean, default: true, required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);
platformRequirementTemplateSchema.index({ normalizedTrade: 1 }, { unique: true });

export type PlatformRequirementTemplateRecord = InferSchemaType<
  typeof platformRequirementTemplateSchema
>;
export const PlatformRequirementTemplate =
  (mongoose.models.PlatformRequirementTemplate as
    Model<PlatformRequirementTemplateRecord> | undefined) ??
  mongoose.model<PlatformRequirementTemplateRecord>(
    "PlatformRequirementTemplate",
    platformRequirementTemplateSchema,
  );
