import "server-only";

import type { Types } from "mongoose";
import { EvidenceDocument } from "@/backend/modules/documents/model";
import { OrganizationMembership } from "@/backend/modules/organizations/models/membership";
import { Organization } from "@/backend/modules/organizations/models/organization";
import { Subcontractor } from "@/backend/modules/subcontractors/model";
import { User } from "@/backend/modules/users/models/user";
import { Worker } from "@/backend/modules/workers/model";
import { ExpiryReminder } from "./model";
import { reminderPolicy } from "./schedule";

type Id = Types.ObjectId | string;

const documentFields =
  "_id organizationId subcontractorId workerId requirementId requirementName expiryDate noExpiry status uploadedAt";

export const findAcceptedDocumentsExpiringBetween = (from: string, to: string) =>
  EvidenceDocument.find({
    status: "accepted",
    noExpiry: false,
    expiryDate: { $gte: from, $lte: to },
  })
    .select(documentFields)
    .lean()
    .exec();

export const findNewerAcceptedDocuments = (
  slots: {
    organizationId: Id;
    subcontractorId: Id;
    workerId?: Id | null;
    requirementId: Id;
    uploadedAt?: Date | null;
  }[],
) =>
  slots.length
    ? EvidenceDocument.find({
        status: "accepted",
        $or: slots.map((slot) => ({
          organizationId: slot.organizationId,
          subcontractorId: slot.subcontractorId,
          workerId: slot.workerId ?? null,
          requirementId: slot.requirementId,
          uploadedAt: { $gt: slot.uploadedAt },
        })),
      })
        .select("_id organizationId subcontractorId workerId requirementId")
        .lean()
        .exec()
    : Promise.resolve([]);

export const findActiveOrganizations = (organizationIds: string[]) =>
  Organization.find({ _id: { $in: organizationIds }, status: "active" })
    .select("_id name")
    .lean()
    .exec();

export const findReminderRecipients = (organizationIds: string[]) =>
  OrganizationMembership.find({
    organizationId: { $in: organizationIds },
    status: "active",
    role: { $in: reminderPolicy.recipientRoles },
  })
    .select("organizationId userId")
    .lean()
    .exec();

export const findActiveUser = (userId: Id) =>
  User.findOne({ _id: userId, status: "active" }).select("_id name email").lean().exec();

export const findActiveMembership = (organizationId: Id, userId: Id) =>
  OrganizationMembership.exists({
    organizationId,
    userId,
    status: "active",
    role: { $in: reminderPolicy.recipientRoles },
  }).exec();

export const findReminderDocument = (organizationId: Id, documentId: Id) =>
  EvidenceDocument.findOne({ _id: documentId, organizationId })
    .select(documentFields)
    .lean()
    .exec();

export const findOwnerName = async (
  organizationId: Id,
  subcontractorId: Id,
  workerId: Id | null | undefined,
) => {
  const [subcontractor, worker] = await Promise.all([
    Subcontractor.findOne({ _id: subcontractorId, organizationId }).select("name").lean().exec(),
    workerId
      ? Worker.findOne({ _id: workerId, organizationId }).select("name").lean().exec()
      : Promise.resolve(null),
  ]);
  return { subcontractorName: subcontractor?.name ?? "", workerName: worker?.name ?? "" };
};

export const findOrganizationName = (organizationId: Id) =>
  Organization.findOne({ _id: organizationId }).select("name").lean().exec();

export const ensureReminder = (
  key: {
    organizationId: Id;
    documentId: Id;
    expiryDate: string;
    stage: number;
    recipientUserId: Id;
  },
  now: Date,
) =>
  ExpiryReminder.updateOne(
    {
      documentId: key.documentId,
      expiryDate: key.expiryDate,
      stage: key.stage,
      recipientUserId: key.recipientUserId,
    },
    {
      $setOnInsert: {
        organizationId: key.organizationId,
        status: "pending",
        attempts: 0,
        nextAttemptAt: now,
      },
    },
    { upsert: true },
  ).exec();

export const claimDueReminder = (now: Date) =>
  ExpiryReminder.findOneAndUpdate(
    {
      attempts: { $lt: reminderPolicy.maxAttempts },
      $or: [
        { status: { $in: ["pending", "failed"] }, nextAttemptAt: { $lte: now } },
        {
          status: "sending",
          updatedAt: {
            $lte: new Date(now.getTime() - reminderPolicy.staleSendingMinutes * 60_000),
          },
        },
      ],
    },
    { $set: { status: "sending" }, $inc: { attempts: 1 } },
    { returnDocument: "after", sort: { nextAttemptAt: 1 } },
  )
    .lean()
    .exec();

export const markReminderSent = (id: Id, now: Date) =>
  ExpiryReminder.updateOne(
    { _id: id, status: "sending" },
    { $set: { status: "sent", sentAt: now, lastError: "" } },
  ).exec();

export const markReminderFailed = (id: Id, error: string, nextAttemptAt: Date) =>
  ExpiryReminder.updateOne(
    { _id: id, status: "sending" },
    { $set: { status: "failed", lastError: error, nextAttemptAt } },
  ).exec();

export const markReminderCancelled = (id: Id, reason: string) =>
  ExpiryReminder.updateOne(
    { _id: id, status: "sending" },
    { $set: { status: "cancelled", lastError: reason } },
  ).exec();
