import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const organizationSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    ownerUserId: { type: Schema.Types.ObjectId, ref: "User" },
    status: { type: String, enum: ["active", "suspended"], default: "active", required: true },
  },
  { timestamps: true, versionKey: false },
);

export type OrganizationRecord = InferSchemaType<typeof organizationSchema>;
export const Organization =
  (mongoose.models.Organization as Model<OrganizationRecord> | undefined) ??
  mongoose.model<OrganizationRecord>("Organization", organizationSchema);
