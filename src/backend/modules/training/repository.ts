import "server-only";

import type { Types } from "mongoose";
import { Organization } from "@/backend/modules/organizations/models/organization";
import { Subcontractor } from "@/backend/modules/subcontractors/model";
import { sharedWorkers, Worker } from "@/backend/modules/workers/model";
import { TrainingEnquiry } from "./model";

export const findOrganizationName = (organizationId: string) =>
  Organization.findById(organizationId).select("name").lean().exec();

export const findActiveSubcontractor = (organizationId: string, subcontractorId: string) =>
  Subcontractor.findOne({ _id: subcontractorId, organizationId, status: "active" })
    .select("_id name")
    .lean()
    .exec();

export const findActiveWorker = (
  organizationId: string,
  subcontractorId: string,
  workerId: string,
) =>
  Worker.findOne({
    _id: workerId,
    organizationId,
    subcontractorId,
    status: "active",
    ...sharedWorkers,
  })
    .select("_id name")
    .lean()
    .exec();

export const createTrainingEnquiry = (values: Record<string, unknown>) =>
  TrainingEnquiry.create(values);

export const recordDelivery = (
  organizationId: string,
  enquiryId: Types.ObjectId,
  sent: boolean,
  at: Date,
) =>
  TrainingEnquiry.updateOne(
    { _id: enquiryId, organizationId },
    {
      $set: sent ? { status: "sent", sentAt: at } : { status: "failed" },
      $push: { events: { action: sent ? "email_sent" : "email_failed", at } },
    },
  ).exec();
