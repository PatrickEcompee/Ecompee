import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const importAuditEventSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    importJobId: { type: Schema.Types.ObjectId, ref: "ImportJob", required: true },
    action: { type: String, enum: ["previewed", "confirmed"], required: true },
    type: {
      type: String,
      enum: ["subcontractors", "workers", "requirements", "staff"],
      required: true,
    },
    summary: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

importAuditEventSchema.index({ organizationId: 1, createdAt: -1 });

export type ImportAuditEventRecord = InferSchemaType<typeof importAuditEventSchema>;
export const ImportAuditEvent =
  (mongoose.models.ImportAuditEvent as Model<ImportAuditEventRecord> | undefined) ??
  mongoose.model<ImportAuditEventRecord>("ImportAuditEvent", importAuditEventSchema);
