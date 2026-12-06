import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const trainingEnquiryEventSchema = new Schema(
  {
    action: { type: String, enum: ["submitted", "email_sent", "email_failed"], required: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User" },
    at: { type: Date, required: true },
  },
  { _id: false },
);

const trainingEnquirySchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    subcontractorId: { type: Schema.Types.ObjectId, ref: "Subcontractor" },
    workerId: { type: Schema.Types.ObjectId, ref: "Worker" },
    course: { type: String, required: true, trim: true, maxlength: 120 },
    otherCourse: { type: String, trim: true, maxlength: 120, default: "" },
    company: { type: String, required: true, trim: true, maxlength: 160 },
    contactName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 40, default: "" },
    location: { type: String, required: true, trim: true, maxlength: 200 },
    traineeCount: { type: Number, required: true, min: 1, max: 500 },
    consentAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ["pending", "sent", "failed"],
      default: "pending",
      required: true,
    },
    sentAt: { type: Date },
    events: { type: [trainingEnquiryEventSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);

trainingEnquirySchema.index({ organizationId: 1, createdAt: -1 });

export type TrainingEnquiryRecord = InferSchemaType<typeof trainingEnquirySchema>;
export const TrainingEnquiry =
  (mongoose.models.TrainingEnquiry as Model<TrainingEnquiryRecord> | undefined) ??
  mongoose.model<TrainingEnquiryRecord>("TrainingEnquiry", trainingEnquirySchema);
