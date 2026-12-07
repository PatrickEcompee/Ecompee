import "server-only";

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { billingIntervals, planKeys, subscriptionStatuses } from "@/shared/constants/plans";

const subscriptionSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      unique: true,
    },
    stripeCustomerId: { type: String, trim: true, index: true },
    stripeSubscriptionId: { type: String, trim: true },
    plan: { type: String, enum: planKeys },
    interval: { type: String, enum: billingIntervals },
    status: { type: String, enum: subscriptionStatuses, required: true },
    currentPeriodEnd: { type: Date },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    lastEventAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

const processedStripeEventSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true },
    type: { type: String, required: true },
    processedAt: { type: Date, required: true },
  },
  { versionKey: false },
);

const planPriceSchema = new Schema(
  {
    plan: { type: String, enum: planKeys, required: true },
    interval: { type: String, enum: billingIntervals, required: true },
    amountCents: { type: Number, required: true, min: 100 },
    stripePriceId: { type: String, required: true, unique: true },
    stripeProductId: { type: String, required: true },
    active: { type: Boolean, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false },
);
planPriceSchema.index(
  { plan: 1, interval: 1 },
  { unique: true, partialFilterExpression: { active: true } },
);

export type PlanPriceRecord = InferSchemaType<typeof planPriceSchema>;
export const PlanPrice =
  (mongoose.models.PlanPrice as Model<PlanPriceRecord> | undefined) ??
  mongoose.model<PlanPriceRecord>("PlanPrice", planPriceSchema);

export type SubscriptionRecord = InferSchemaType<typeof subscriptionSchema>;
export const Subscription =
  (mongoose.models.Subscription as Model<SubscriptionRecord> | undefined) ??
  mongoose.model<SubscriptionRecord>("Subscription", subscriptionSchema);

export type ProcessedStripeEventRecord = InferSchemaType<typeof processedStripeEventSchema>;
export const ProcessedStripeEvent =
  (mongoose.models.ProcessedStripeEvent as Model<ProcessedStripeEventRecord> | undefined) ??
  mongoose.model<ProcessedStripeEventRecord>("ProcessedStripeEvent", processedStripeEventSchema);
