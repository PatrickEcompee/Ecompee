import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { auditActionNames, auditActorTypes, auditTargetTypes } from "@/shared/constants/audit";

const auditEventSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization" },
    actorType: { type: String, enum: auditActorTypes, required: true },
    actorUserId: { type: Schema.Types.ObjectId, ref: "User" },
    action: { type: String, enum: auditActionNames, required: true },
    targetType: { type: String, enum: Object.keys(auditTargetTypes), required: true },
    targetId: { type: Schema.Types.ObjectId },
    occurredAt: { type: Date, required: true },
  },
  { versionKey: false, strict: "throw" },
);

auditEventSchema.index({ occurredAt: -1 });
auditEventSchema.index({ organizationId: 1, occurredAt: -1 });

export type AuditEventRecord = InferSchemaType<typeof auditEventSchema>;
export const AuditEvent =
  (mongoose.models.AuditEvent as Model<AuditEventRecord> | undefined) ??
  mongoose.model<AuditEventRecord>("AuditEvent", auditEventSchema);
