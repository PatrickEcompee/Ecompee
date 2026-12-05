import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const securityAuditEventSchema = new Schema(
  {
    actorUserId: { type: Schema.Types.ObjectId, ref: "User" },
    actorType: { type: String, enum: ["user", "operations"], default: "user", required: true },
    operatorIdentity: { type: String, trim: true, maxlength: 160 },
    secondApproverIdentity: { type: String, trim: true, maxlength: 160 },
    targetUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization" },
    action: { type: String, required: true, trim: true, maxlength: 80 },
    reason: { type: String, trim: true, maxlength: 500 },
    verificationReference: { type: String, trim: true, maxlength: 160 },
    correlationId: { type: String, trim: true, maxlength: 160 },
    occurredAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false },
);

securityAuditEventSchema.index({ targetUserId: 1, occurredAt: -1 });
securityAuditEventSchema.index({ actorUserId: 1, occurredAt: -1 });

export type SecurityAuditEventRecord = InferSchemaType<typeof securityAuditEventSchema>;
export const SecurityAuditEvent =
  (mongoose.models.SecurityAuditEvent as Model<SecurityAuditEventRecord> | undefined) ??
  mongoose.model<SecurityAuditEventRecord>("SecurityAuditEvent", securityAuditEventSchema);
