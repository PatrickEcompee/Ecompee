import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const membershipSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: {
      type: String,
      enum: ["contractor_admin", "contractor_reviewer"],
      required: true,
    },
    status: {
      type: String,
      enum: ["active", "invited", "suspended"],
      default: "active",
      required: true,
    },
  },
  { timestamps: true, versionKey: false },
);

membershipSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
membershipSchema.index({ userId: 1, status: 1, organizationId: 1 });

export type MembershipRecord = InferSchemaType<typeof membershipSchema>;
export const OrganizationMembership =
  (mongoose.models.OrganizationMembership as Model<MembershipRecord> | undefined) ??
  mongoose.model<MembershipRecord>("OrganizationMembership", membershipSchema);
