import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { reminderStageOptions } from "@/shared/constants/reminders";
import { uploadSizeLimitsMb, uploadTypeOptions } from "@/shared/constants/uploads";

const platformSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, enum: ["platform"], default: "platform" },
    uploads: {
      allowedTypes: { type: [{ type: String, enum: uploadTypeOptions }], default: undefined },
      maxFileSizeMb: { type: Number, min: uploadSizeLimitsMb.min, max: uploadSizeLimitsMb.max },
    },
    reminders: {
      stages: { type: [{ type: Number, enum: reminderStageOptions }], default: undefined },
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false },
);

export type PlatformSettingsRecord = InferSchemaType<typeof platformSettingsSchema>;
export const PlatformSettings =
  (mongoose.models.PlatformSettings as Model<PlatformSettingsRecord> | undefined) ??
  mongoose.model<PlatformSettingsRecord>("PlatformSettings", platformSettingsSchema);
