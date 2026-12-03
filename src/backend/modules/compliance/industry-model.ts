import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const industrySchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    value: { type: String, trim: true, maxlength: 100 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    normalizedName: { type: String, required: true, trim: true },
    status: { type: String, enum: ["active", "archived"], default: "active", required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);
industrySchema.index({ organizationId: 1, normalizedName: 1 }, { unique: true });
industrySchema.index(
  { organizationId: 1, value: 1 },
  { unique: true, partialFilterExpression: { value: { $exists: true } } },
);

export type IndustryRecord = InferSchemaType<typeof industrySchema>;
export const IndustryModel =
  (mongoose.models.Industry as Model<IndustryRecord> | undefined) ??
  mongoose.model<IndustryRecord>("Industry", industrySchema);
