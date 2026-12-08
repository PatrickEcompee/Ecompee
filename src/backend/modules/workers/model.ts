import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const workerSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    subcontractorId: { type: Schema.Types.ObjectId, ref: "Subcontractor", required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    normalizedName: { type: String, required: true, trim: true },
    industry: { type: String, required: true, maxlength: 100 },
    role: { type: String, required: true, trim: true, maxlength: 80 },
    status: { type: String, enum: ["active", "archived"], default: "active", required: true },
    addedByPortal: { type: Boolean, default: false },
    sharedWithCompany: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);

workerSchema.index({ organizationId: 1, subcontractorId: 1, normalizedName: 1 }, { unique: true });
workerSchema.index({ organizationId: 1, status: 1, name: 1 });

export const sharedWorkers = { sharedWithCompany: { $ne: false } };

export type WorkerRecord = InferSchemaType<typeof workerSchema>;
export const Worker =
  (mongoose.models.Worker as Model<WorkerRecord> | undefined) ??
  mongoose.model<WorkerRecord>("Worker", workerSchema);
