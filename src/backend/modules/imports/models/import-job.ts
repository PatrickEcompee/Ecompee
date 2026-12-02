import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const importJobSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    confirmedBy: { type: Schema.Types.ObjectId, ref: "User" },
    type: {
      type: String,
      enum: ["subcontractors", "workers", "requirements", "staff"],
      required: true,
    },
    filename: { type: String, required: true, maxlength: 255 },
    status: { type: String, enum: ["ready", "blocked", "completed"], required: true },
    rowCount: { type: Number, required: true },
    rows: { type: [Schema.Types.Mixed], default: [] },
    errors: { type: [Schema.Types.Mixed], default: [] },
    duplicates: { type: [Schema.Types.Mixed], default: [] },
    result: { type: Schema.Types.Mixed },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
);

importJobSchema.index({ organizationId: 1, createdAt: -1 });
importJobSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type ImportJobRecord = InferSchemaType<typeof importJobSchema>;
export const ImportJob =
  (mongoose.models.ImportJob as Model<ImportJobRecord> | undefined) ??
  mongoose.model<ImportJobRecord>("ImportJob", importJobSchema);
