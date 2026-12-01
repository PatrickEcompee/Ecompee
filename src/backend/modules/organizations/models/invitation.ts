import "server-only";
import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const invitationSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ["contractor_admin", "contractor_reviewer"], required: true },
    tokenHash: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
);
invitationSchema.index({ tokenHash: 1 }, { unique: true });
invitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
type InvitationRecord = InferSchemaType<typeof invitationSchema>;
export const Invitation =
  (mongoose.models.Invitation as Model<InvitationRecord> | undefined) ??
  mongoose.model<InvitationRecord>("Invitation", invitationSchema);
