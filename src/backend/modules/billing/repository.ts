import "server-only";

import { Types } from "mongoose";
import { Organization } from "@/backend/modules/organizations/models/organization";
import type { BillingInterval, PlanKey } from "@/shared/constants/plans";
import { PlanPrice, ProcessedStripeEvent, Subscription } from "./model";

export const findOrganizationName = (organizationId: string) =>
  Organization.findById(organizationId).select("name").lean().exec();

export const findSubscription = (organizationId: string) =>
  Subscription.findOne({ organizationId }).lean().exec();

export const findSubscriptionByCustomer = (stripeCustomerId: string) =>
  Subscription.findOne({ stripeCustomerId }).lean().exec();

export const organizationExists = async (organizationId: string) =>
  Types.ObjectId.isValid(organizationId) &&
  (await Organization.exists({ _id: organizationId, status: "active" })) !== null;

export async function claimStripeEvent(eventId: string, type: string, at: Date) {
  try {
    await ProcessedStripeEvent.create({ eventId, type, processedAt: at });
    return true;
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return false;
    throw error;
  }
}

export const releaseStripeEvent = (eventId: string) =>
  ProcessedStripeEvent.deleteOne({ eventId }).exec();

export async function saveSubscription(
  organizationId: string,
  values: Record<string, unknown>,
  eventAt: Date,
  onInsert: Record<string, unknown> = {},
) {
  try {
    await Subscription.updateOne(
      {
        organizationId,
        $or: [{ lastEventAt: { $exists: false } }, { lastEventAt: { $lte: eventAt } }],
      },
      {
        $set: { ...values, lastEventAt: eventAt },
        ...(Object.keys(onInsert).length ? { $setOnInsert: onInsert } : {}),
      },
      { upsert: true },
    ).exec();
    return true;
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return false;
    throw error;
  }
}

export const listActivePlanPrices = () => PlanPrice.find({ active: true }).lean().exec();

export const findActivePlanPrice = (plan: PlanKey, interval: BillingInterval) =>
  PlanPrice.findOne({ plan, interval, active: true }).lean().exec();

export const findPlanPriceByStripeId = (stripePriceId: string) =>
  PlanPrice.findOne({ stripePriceId }).lean().exec();

export const findPlanProductId = async (plan: PlanKey) =>
  (await PlanPrice.findOne({ plan }).sort({ createdAt: -1 }).lean().exec())?.stripeProductId;

export async function replaceActivePlanPrice(values: {
  plan: PlanKey;
  interval: BillingInterval;
  amountCents: number;
  stripePriceId: string;
  stripeProductId: string;
  createdBy: string;
}) {
  const { plan, interval } = values;
  await PlanPrice.updateMany({ plan, interval, active: true }, { $set: { active: false } }).exec();
  await PlanPrice.create({ ...values, active: true });
}
