import "server-only";

import { RequirementTemplate } from "@/backend/modules/compliance/model";
import { ExpiryReminder } from "@/backend/modules/reminders/model";
import { OrganizationMembership } from "@/backend/modules/organizations/models/membership";
import { DocumentRequest } from "@/backend/modules/requests/model";
import { Subcontractor } from "@/backend/modules/subcontractors/model";
import { User } from "@/backend/modules/users/models/user";
import { sharedWorkers, Worker } from "@/backend/modules/workers/model";
import { EvidenceDocument } from "./model";

const reviewableStatuses: ("awaiting_review" | "accepted" | "rejected")[] = [
  "awaiting_review",
  "accepted",
  "rejected",
];
const listFields =
  "_id requestId ownerType subcontractorId workerId requirementId requirementName fileName size status uploadedAt expiryDate noExpiry reviewedAt reviewedBy";

export const createEvidenceDocumentRecord = (values: Record<string, unknown>) =>
  EvidenceDocument.create(values);

export const countRequestUploads = (organizationId: string, requestId: string) =>
  EvidenceDocument.countDocuments({ organizationId, requestId }).exec();

export const findUploadingDocument = (
  organizationId: string,
  requestId: string,
  documentId: string,
) =>
  EvidenceDocument.findOne({ _id: documentId, organizationId, requestId, status: "uploading" })
    .lean()
    .exec();

export const markDocumentUploaded = (organizationId: string, documentId: string) =>
  EvidenceDocument.findOneAndUpdate(
    { _id: documentId, organizationId, status: "uploading" },
    { $set: { status: "awaiting_review", uploadedAt: new Date() } },
    { returnDocument: "after" },
  )
    .lean()
    .exec();

export const markDocumentUploadFailed = (organizationId: string, documentId: string) =>
  EvidenceDocument.updateOne(
    { _id: documentId, organizationId, status: "uploading" },
    { $set: { status: "upload_failed" } },
  ).exec();

export const findSubmittedItemIds = (organizationId: string, requestId: string) =>
  EvidenceDocument.distinct("requestItemId", {
    organizationId,
    requestId,
    status: { $in: ["awaiting_review", "accepted"] },
  }).exec();

export const findRequestItemDocuments = (organizationId: string, requestId: string) =>
  EvidenceDocument.find({
    organizationId,
    requestId,
    status: { $in: ["awaiting_review", "accepted", "rejected"] },
  })
    .select("requestItemId status fileName uploadedAt rejectionReason expiryDate noExpiry")
    .sort({ uploadedAt: -1 })
    .lean()
    .exec();

export const findDownloadableDocument = (organizationId: string, documentId: string) =>
  EvidenceDocument.findOne({
    _id: documentId,
    organizationId,
    status: { $in: ["awaiting_review", "accepted", "rejected"] },
    scanStatus: { $ne: "infected" },
  })
    .select("_id fileName contentType")
    .lean()
    .exec();

export const findReviewableDocuments = (organizationId: string) =>
  EvidenceDocument.find({ organizationId, status: { $in: reviewableStatuses } })
    .select(listFields)
    .sort({ uploadedAt: -1 })
    .limit(5000)
    .lean()
    .exec();

export const findReviewableDocument = (organizationId: string, documentId: string) =>
  EvidenceDocument.findOne({
    _id: documentId,
    organizationId,
    status: { $in: reviewableStatuses },
  })
    .lean()
    .exec();

export const findDocumentHistory = (
  organizationId: string,
  subcontractorId: string,
  requirementId: string,
  workerId: string | null,
) =>
  EvidenceDocument.find({
    organizationId,
    subcontractorId,
    requirementId,
    workerId: workerId ?? { $exists: false },
    status: { $in: reviewableStatuses },
  })
    .select("_id fileName uploadedAt reviewHistory")
    .sort({ uploadedAt: 1 })
    .lean()
    .exec();

export const recordReviewDecision = (
  organizationId: string,
  documentId: string,
  values: Record<string, unknown>,
  event: Record<string, unknown>,
) =>
  EvidenceDocument.findOneAndUpdate(
    { _id: documentId, organizationId, status: "awaiting_review" },
    { $set: values, $push: { reviewHistory: event } },
    { returnDocument: "after" },
  )
    .lean()
    .exec();

export const updateDocumentMetadata = (
  organizationId: string,
  documentId: string,
  values: Record<string, unknown>,
  event: Record<string, unknown>,
) =>
  EvidenceDocument.findOneAndUpdate(
    { _id: documentId, organizationId, status: { $in: ["awaiting_review", "accepted"] } },
    { $set: values, $push: { reviewHistory: event } },
    { returnDocument: "after" },
  )
    .lean()
    .exec();

export const findActiveOwners = (organizationId: string) =>
  Promise.all([
    Subcontractor.find({ organizationId, status: "active" })
      .select("_id name industry")
      .lean()
      .exec(),
    Worker.find({ organizationId, status: "active", ...sharedWorkers })
      .select("_id name industry subcontractorId")
      .lean()
      .exec(),
  ]);

export const findOwnerNames = (
  organizationId: string,
  subcontractorIds: string[],
  workerIds: string[],
) =>
  Promise.all([
    Subcontractor.find({ organizationId, _id: { $in: subcontractorIds } })
      .select("_id name industry")
      .lean()
      .exec(),
    Worker.find({ organizationId, _id: { $in: workerIds } })
      .select("_id name industry")
      .lean()
      .exec(),
  ]);

export const findOrganizationTemplates = (organizationId: string) =>
  RequirementTemplate.find({ organizationId }).select("industry requirements").lean().exec();

export const findOpenRequests = (organizationId: string) =>
  DocumentRequest.find({
    organizationId,
    status: { $in: ["sent", "viewed", "submitted"] },
    expiresAt: { $gt: new Date() },
  })
    .select("subcontractorId items")
    .lean()
    .exec();

export const findUserNames = (userIds: string[]) =>
  User.find({ _id: { $in: userIds } })
    .select("_id name")
    .lean()
    .exec();

export const countActiveReviewers = (organizationId: string) =>
  OrganizationMembership.countDocuments({
    organizationId,
    status: "active",
    role: { $in: ["contractor_admin", "contractor_reviewer"] },
  }).exec();

export const findAcceptedDocuments = (organizationId: string) =>
  EvidenceDocument.find({ organizationId, status: "accepted" })
    .select(
      "_id subcontractorId workerId requirementId requirementName expiryDate noExpiry uploadedAt",
    )
    .sort({ uploadedAt: -1 })
    .limit(5000)
    .lean()
    .exec();

export const findDocumentReminders = (organizationId: string, documentIds: string[]) =>
  ExpiryReminder.find({
    organizationId,
    documentId: { $in: documentIds },
    status: { $ne: "cancelled" },
  })
    .select("documentId expiryDate stage status sentAt")
    .lean()
    .exec();

export const findDecisionsSince = (organizationId: string, since: Date) =>
  EvidenceDocument.find({
    organizationId,
    reviewHistory: {
      $elemMatch: { action: { $in: ["accepted", "rejected"] }, at: { $gte: since } },
    },
  })
    .select(
      "_id requirementName subcontractorId workerId reviewHistory.action reviewHistory.at reviewHistory.actorId reviewHistory.reason",
    )
    .limit(500)
    .lean()
    .exec();

export const findRequestsSince = (organizationId: string, since: Date) =>
  DocumentRequest.find({ organizationId, createdAt: { $gte: since } })
    .select("subcontractorId items.requirementName createdAt")
    .sort({ createdAt: -1 })
    .limit(20)
    .lean()
    .exec();

export const findRemindersSentSince = (organizationId: string, since: Date) =>
  ExpiryReminder.find({ organizationId, status: "sent", sentAt: { $gte: since } })
    .select("documentId stage sentAt")
    .sort({ sentAt: -1 })
    .limit(50)
    .lean()
    .exec();

export const findRequestEventsSince = (organizationId: string, since: Date, now: Date) =>
  DocumentRequest.find({
    organizationId,
    $or: [
      { viewedAt: { $gte: since } },
      { submittedAt: { $gte: since } },
      { status: { $in: ["sent", "viewed"] }, expiresAt: { $gte: since, $lte: now } },
    ],
  })
    .select("_id subcontractorId items.requirementName status viewedAt submittedAt expiresAt")
    .limit(200)
    .lean()
    .exec();

export const findUserRemindersSince = (organizationId: string, userId: string, since: Date) =>
  ExpiryReminder.find({
    organizationId,
    recipientUserId: userId,
    status: "sent",
    sentAt: { $gte: since },
  })
    .select("documentId stage expiryDate sentAt")
    .sort({ sentAt: -1 })
    .limit(100)
    .lean()
    .exec();
