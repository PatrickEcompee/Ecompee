import "server-only";

import { Types } from "mongoose";
import { requireSession } from "@/backend/auth/session";
import { businessToday } from "@/shared/utils/dates";
import type { z } from "zod";
import {
  createPrivateDownloadUrl,
  createPrivateUploadUrl,
  deletePrivateDocument,
  getPrivateDocumentDetails,
  readPrivateDocument,
  readPrivateDocumentPrefix,
} from "@/backend/integrations/storage/r2";
import {
  findOpenUploadLinkRequest,
  listSubcontractorRequests,
  recordRequestSubmission,
  resolveUploadLink,
  type UploadSource,
} from "@/backend/modules/requests/service";
import { recordAuditEvent } from "@/backend/modules/audit/service";
import { getReminderStages, getUploadRules } from "@/backend/modules/platform-settings/rules";
import { addDays, daysUntil } from "@/backend/modules/reminders/schedule";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import { hasPermission } from "@/shared/constants/permissions";
import {
  matchesFileSignature,
  megabyte,
  validateUploadDeclaration,
  type AllowedUploadType,
} from "@/shared/constants/uploads";
import * as repository from "./repository";
import type {
  beginUploadInputSchema,
  documentMetadataInputSchema,
  reviewDecisionInputSchema,
} from "./validation";

type BeginUploadInput = z.infer<typeof beginUploadInputSchema>;
type ReviewDecisionInput = z.infer<typeof reviewDecisionInputSchema>;
type DocumentMetadataInput = z.infer<typeof documentMetadataInputSchema>;
type RequestItem = {
  _id: Types.ObjectId;
  requirementId: Types.ObjectId;
  requirementName: string;
  workerId?: Types.ObjectId | null;
};

const maxUploadsPerRequest = 50;
const signatureBytes = 8;

export type UploadItemStatus = "outstanding" | "awaiting_review" | "accepted" | "rejected";

type ItemDocument = {
  _id?: Types.ObjectId;
  requestItemId: Types.ObjectId;
  status: string;
  fileName: string;
  uploadedAt?: Date | null;
  rejectionReason?: string | null;
  expiryDate?: string | null;
  noExpiry?: boolean | null;
};

function latestByItem(documents: ItemDocument[]) {
  const latest = new Map<string, ItemDocument>();
  for (const document of documents) {
    const key = document.requestItemId.toString();
    if (!latest.has(key)) latest.set(key, document);
  }
  return latest;
}

export async function listPortalRequests(organizationId: string, subcontractorId: string) {
  const requests = await listSubcontractorRequests(organizationId, subcontractorId);
  return Promise.all(
    requests.map(async (request) => {
      const latest = latestByItem(
        await repository.findRequestItemDocuments(organizationId, request.id),
      );
      return {
        id: request.id,
        status: request.status,
        sentAt: request.sentAt,
        expiresAt: request.expiresAt,
        items: request.items.map((item) => {
          const document = latest.get(item.id);
          return {
            id: item.id,
            documentId: document?._id ? String(document._id) : null,
            requirementName: item.requirementName,
            workerId: item.workerId,
            workerName: item.workerName,
            status: (document?.status ?? "outstanding") as UploadItemStatus,
            rejectionReason:
              document?.status === "rejected" ? document.rejectionReason || null : null,
            expiryDate:
              document?.status === "accepted" && !document.noExpiry
                ? document.expiryDate || null
                : null,
          };
        }),
      };
    }),
  );
}

export async function getUploadLinkRequest(source: UploadSource) {
  const link = await resolveUploadLink(source);
  if (!link.allowed) return link;
  const [documents, uploadRules] = await Promise.all([
    repository.findRequestItemDocuments(link.organizationId, link.request.id),
    getUploadRules(),
  ]);
  const latest = latestByItem(documents);
  return {
    allowed: true as const,
    request: {
      ...link.request,
      uploadRules,
      items: link.request.items.map((item) => {
        const document = latest.get(item.id);
        return {
          ...item,
          status: (document?.status ?? "outstanding") as UploadItemStatus,
          fileName: document?.fileName ?? null,
          uploadedAt: document?.uploadedAt?.toISOString() ?? null,
          rejectionReason:
            document?.status === "rejected" ? document.rejectionReason || null : null,
        };
      }),
    },
  };
}

export async function beginEvidenceUpload(source: UploadSource, input: BeginUploadInput) {
  const link = await findOpenUploadLinkRequest(source);
  if (!link.allowed) return link;
  const { request } = link;
  const item = (request.items as RequestItem[]).find(
    (entry) => entry._id.toString() === input.itemId,
  );
  if (!item) return { allowed: false as const, reason: "requirement_not_requested" as const };

  const declaration = validateUploadDeclaration(input, await getUploadRules());
  if (declaration !== "ok") return { allowed: false as const, reason: declaration };

  const organizationId = request.organizationId.toString();
  const requestId = request._id.toString();
  if ((await repository.countRequestUploads(organizationId, requestId)) >= maxUploadsPerRequest)
    return { allowed: false as const, reason: "upload_limit" as const };

  const documentId = new Types.ObjectId();
  const upload = await createPrivateUploadUrl({
    organizationId,
    documentId: documentId.toString(),
    contentType: input.contentType,
    contentLength: input.size,
  });
  await repository.createEvidenceDocumentRecord({
    _id: documentId,
    organizationId: request.organizationId,
    requestId: request._id,
    requestItemId: item._id,
    ownerType: item.workerId ? "worker" : "company",
    subcontractorId: request.subcontractorId,
    ...(item.workerId ? { workerId: item.workerId } : {}),
    requirementId: item.requirementId,
    requirementName: item.requirementName,
    fileName: input.fileName,
    contentType: input.contentType,
    size: input.size,
    status: "uploading",
  });
  return {
    allowed: true as const,
    documentId: documentId.toString(),
    uploadUrl: upload.uploadUrl,
    expiresInSeconds: upload.expiresInSeconds,
  };
}

export async function completeEvidenceUpload(source: UploadSource, documentId: string) {
  const link = await findOpenUploadLinkRequest(source);
  if (!link.allowed) return link;
  if (!Types.ObjectId.isValid(documentId))
    return { allowed: false as const, reason: "not_found" as const };
  const organizationId = link.request.organizationId.toString();
  const requestId = link.request._id.toString();
  const document = await repository.findUploadingDocument(organizationId, requestId, documentId);
  if (!document) return { allowed: false as const, reason: "not_found" as const };

  const stored = await getPrivateDocumentDetails(organizationId, documentId);
  if (!stored) return { allowed: false as const, reason: "upload_missing" as const };

  const rules = await getUploadRules();
  const valid =
    stored.size === document.size &&
    stored.size <= rules.maxFileSizeMb * megabyte &&
    stored.contentType === document.contentType &&
    rules.allowedTypes.includes(document.contentType as AllowedUploadType) &&
    matchesFileSignature(
      document.contentType as AllowedUploadType,
      await readPrivateDocumentPrefix(organizationId, documentId, signatureBytes),
    );
  if (!valid) {
    await deletePrivateDocument(organizationId, documentId);
    await repository.markDocumentUploadFailed(organizationId, documentId);
    return { allowed: false as const, reason: "invalid_file" as const };
  }

  const uploaded = await repository.markDocumentUploaded(organizationId, documentId);
  if (!uploaded) return { allowed: false as const, reason: "not_found" as const };
  await recordAuditEvent({
    action: "document.uploaded",
    ...(typeof source === "string"
      ? { actorType: "upload_link" as const }
      : { actorType: "user" as const, actorUserId: source.userId }),
    organizationId,
    targetType: "document",
    targetId: documentId,
  });

  const submitted = new Set(
    (await repository.findSubmittedItemIds(organizationId, requestId)).map(String),
  );
  if ((link.request.items as RequestItem[]).every((entry) => submitted.has(entry._id.toString())))
    await recordRequestSubmission(organizationId, requestId);

  return {
    allowed: true as const,
    document: { id: documentId, status: "awaiting_review" as const },
  };
}

export async function createEvidenceDownloadUrl(organizationId: string, documentId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:read");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(documentId))
    return { allowed: false as const, reason: "not_found" as const };
  const document = await repository.findDownloadableDocument(access.organizationId, documentId);
  if (!document) return { allowed: false as const, reason: "not_found" as const };
  return {
    allowed: true as const,
    url: await createPrivateDownloadUrl(access.organizationId, documentId, document.fileName),
    fileName: document.fileName,
  };
}

export type EvidenceStatus =
  "missing" | "requested" | "awaiting_review" | "accepted" | "rejected" | "expiring" | "expired";

const expiringWithinDays = 60;
const dayMs = 24 * 60 * 60 * 1000;

function dublinDate(value: Date) {
  return value.toLocaleDateString("en-CA", { timeZone: "Europe/Dublin" });
}

function slotKey(subcontractorId: unknown, workerId: unknown, requirementId: unknown) {
  return `${String(subcontractorId)}:${workerId ? String(workerId) : "company"}:${String(requirementId)}`;
}

export function resolveEvidenceStatus(
  document: { status: string; expiryDate?: string | null; noExpiry?: boolean | null },
  now = new Date(),
): EvidenceStatus {
  if (document.status !== "accepted") return document.status as EvidenceStatus;
  if (document.noExpiry || !document.expiryDate) return "accepted";
  const today = dublinDate(now);
  if (document.expiryDate < today) return "expired";
  const limit = dublinDate(new Date(now.getTime() + expiringWithinDays * dayMs));
  return document.expiryDate <= limit ? "expiring" : "accepted";
}

type ReviewableDocument = Awaited<ReturnType<typeof repository.findReviewableDocuments>>[number];

async function loadNames(
  organizationId: string,
  documents: { subcontractorId: Types.ObjectId; workerId?: Types.ObjectId | null }[],
) {
  const [subcontractors, workers] = await repository.findOwnerNames(
    organizationId,
    [...new Set(documents.map((item) => item.subcontractorId.toString()))],
    [...new Set(documents.flatMap((item) => (item.workerId ? [item.workerId.toString()] : [])))],
  );
  return {
    subcontractors: new Map(subcontractors.map((item) => [item._id.toString(), item])),
    workers: new Map(workers.map((item) => [item._id.toString(), item])),
  };
}

export async function listEvidenceLibrary(organizationId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:read");
  if (!access.allowed) return access;
  const { records } = await loadEvidenceRows(access.organizationId);
  return { allowed: true as const, records };
}

async function loadEvidenceRows(organizationId: string, now = new Date()) {
  const [documents, [subcontractors, workers], templates, requests] = await Promise.all([
    repository.findReviewableDocuments(organizationId),
    repository.findActiveOwners(organizationId),
    repository.findOrganizationTemplates(organizationId),
    repository.findOpenRequests(organizationId),
  ]);
  const names = await loadNames(organizationId, documents);
  for (const item of subcontractors) names.subcontractors.set(item._id.toString(), item);
  for (const item of workers) names.workers.set(item._id.toString(), item);

  const rows = new Map<string, ReturnType<typeof libraryRow>>();
  function libraryRow(values: {
    subcontractorId: string;
    workerId: string | null;
    requirementName: string;
    status: EvidenceStatus;
    document?: ReviewableDocument;
  }) {
    const subcontractor = names.subcontractors.get(values.subcontractorId);
    const worker = values.workerId ? names.workers.get(values.workerId) : undefined;
    return {
      key: "",
      documentId: values.document?._id.toString() ?? null,
      requirementName: values.requirementName,
      fileName: values.document?.fileName ?? null,
      ownerType: values.workerId ? ("worker" as const) : ("company" as const),
      subcontractorId: values.subcontractorId,
      subcontractorName: subcontractor?.name ?? "Unknown subcontractor",
      workerId: values.workerId,
      workerName: worker?.name ?? null,
      industry: worker?.industry ?? subcontractor?.industry ?? "",
      status: values.status,
      submittedAt: values.document?.uploadedAt?.toISOString() ?? null,
      expiryDate:
        values.document?.status === "accepted" ? values.document.expiryDate || null : null,
      noExpiry: values.document?.status === "accepted" ? Boolean(values.document.noExpiry) : false,
    };
  }
  function add(key: string, row: ReturnType<typeof libraryRow>) {
    if (!rows.has(key)) rows.set(key, { ...row, key });
  }

  for (const document of documents) {
    add(
      slotKey(document.subcontractorId, document.workerId, document.requirementId),
      libraryRow({
        subcontractorId: document.subcontractorId.toString(),
        workerId: document.workerId?.toString() ?? null,
        requirementName: document.requirementName,
        status: resolveEvidenceStatus(document, now),
        document,
      }),
    );
  }

  const requested = new Map<
    string,
    { subcontractorId: string; workerId: string | null; name: string }
  >();
  for (const request of requests) {
    for (const item of request.items) {
      requested.set(slotKey(request.subcontractorId, item.workerId, item.requirementId), {
        subcontractorId: request.subcontractorId.toString(),
        workerId: item.workerId?.toString() ?? null,
        name: item.requirementName,
      });
    }
  }

  const byIndustry = new Map(
    templates.map((template) => [template.industry, template.requirements]),
  );
  const slots: {
    subcontractorId: string;
    workerId: string | null;
    requirementId: string;
    name: string;
  }[] = [];
  for (const subcontractor of subcontractors) {
    for (const requirement of byIndustry.get(subcontractor.industry) ?? []) {
      if (requirement.scope === "company")
        slots.push({
          subcontractorId: subcontractor._id.toString(),
          workerId: null,
          requirementId: requirement._id.toString(),
          name: requirement.name,
        });
    }
  }
  for (const worker of workers) {
    for (const requirement of byIndustry.get(worker.industry) ?? []) {
      if (requirement.scope === "worker")
        slots.push({
          subcontractorId: worker.subcontractorId.toString(),
          workerId: worker._id.toString(),
          requirementId: requirement._id.toString(),
          name: requirement.name,
        });
    }
  }
  for (const slot of slots) {
    const key = slotKey(slot.subcontractorId, slot.workerId, slot.requirementId);
    add(
      key,
      libraryRow({
        subcontractorId: slot.subcontractorId,
        workerId: slot.workerId,
        requirementName: slot.name,
        status: requested.has(key) ? "requested" : "missing",
      }),
    );
  }
  for (const [key, item] of requested) {
    add(
      key,
      libraryRow({
        subcontractorId: item.subcontractorId,
        workerId: item.workerId,
        requirementName: item.name,
        status: "requested",
      }),
    );
  }

  return { records: [...rows.values()], subcontractors, workers, documents };
}

export type ReminderSlotState = "sent" | "failed" | "scheduled" | "not_sent";

const dueSoonDays = 30;
const historyLimit = 10;

export async function listExpiryCalendar(organizationId: string, now = new Date()) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:read");
  if (!access.allowed) return access;
  const accepted = await repository.findAcceptedDocuments(access.organizationId);
  const seen = new Set<string>();
  const current = accepted.filter((document) => {
    const key = slotKey(document.subcontractorId, document.workerId, document.requirementId);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const dated = current
    .filter((document) => !document.noExpiry && document.expiryDate)
    .sort((a, b) => a.expiryDate!.localeCompare(b.expiryDate!));
  const [names, reminders, reminderStages] = await Promise.all([
    loadNames(access.organizationId, dated),
    repository.findDocumentReminders(
      access.organizationId,
      dated.map((document) => document._id.toString()),
    ),
    getReminderStages(),
  ]);

  const today = dublinDate(now);
  const dueLimit = addDays(today, dueSoonDays);
  const items = dated.map((document) => {
    const expiryDate = document.expiryDate!;
    const records = reminders.filter(
      (item) =>
        item.documentId.toString() === document._id.toString() && item.expiryDate === expiryDate,
    );
    const subcontractorName =
      names.subcontractors.get(document.subcontractorId.toString())?.name ??
      "Unknown subcontractor";
    const workerName = document.workerId
      ? (names.workers.get(document.workerId.toString())?.name ?? null)
      : null;
    return {
      documentId: document._id.toString(),
      requirementName: document.requirementName,
      subcontractorName,
      ownerName: workerName ?? subcontractorName,
      expiryDate,
      status: resolveEvidenceStatus({ status: "accepted", expiryDate }, now),
      reminders: reminderStages.map((stage) => {
        const date = addDays(expiryDate, -stage);
        const stageRecords = records.filter((item) => item.stage === stage);
        const state: ReminderSlotState = stageRecords.some((item) => item.status === "sent")
          ? "sent"
          : stageRecords.some((item) => item.status === "failed")
            ? "failed"
            : stageRecords.length || date >= today
              ? "scheduled"
              : "not_sent";
        return { stage, date, state };
      }),
    };
  });

  const sent = new Map<string, { at: Date; stage: number; documentId: string }>();
  for (const item of reminders) {
    if (item.status !== "sent" || !item.sentAt) continue;
    const key = `${item.documentId.toString()}:${item.expiryDate}:${item.stage}`;
    const existing = sent.get(key);
    if (!existing || item.sentAt < existing.at)
      sent.set(key, { at: item.sentAt, stage: item.stage, documentId: item.documentId.toString() });
  }
  const byId = new Map(items.map((item) => [item.documentId, item]));
  const history = [
    ...[...sent.values()].flatMap((entry) => {
      const item = byId.get(entry.documentId);
      return item
        ? [
            {
              kind: "reminder" as const,
              stage: entry.stage,
              requirementName: item.requirementName,
              subcontractorName: item.subcontractorName,
              at: entry.at.toISOString(),
            },
          ]
        : [];
    }),
    ...items
      .filter((item) => item.expiryDate < today)
      .map((item) => ({
        kind: "expired" as const,
        stage: null,
        requirementName: item.requirementName,
        subcontractorName: item.subcontractorName,
        at: new Date(`${item.expiryDate}T00:00:00Z`).toISOString(),
      })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, historyLimit);

  return {
    allowed: true as const,
    today,
    stats: {
      dueSoon: items.filter((item) => item.expiryDate >= today && item.expiryDate <= dueLimit)
        .length,
      overdue: items.filter((item) => item.expiryDate < today).length,
      upcoming: items.filter((item) => item.expiryDate >= today).length,
      noExpiry: current.filter((document) => document.noExpiry).length,
    },
    items,
    history,
  };
}

export async function listReviewQueue(organizationId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:read");
  if (!access.allowed) return access;
  const [documents, activeReviewers] = await Promise.all([
    repository.findReviewableDocuments(access.organizationId),
    repository.countActiveReviewers(access.organizationId),
  ]);
  const names = await loadNames(access.organizationId, documents);
  const now = new Date();
  const today = dublinDate(now);
  const awaiting = documents.filter((item) => item.status === "awaiting_review");
  const oldest = awaiting.reduce<Date | null>(
    (current, item) =>
      item.uploadedAt && (!current || item.uploadedAt < current) ? item.uploadedAt : current,
    null,
  );
  return {
    allowed: true as const,
    stats: {
      awaitingReview: awaiting.length,
      submittedToday: documents.filter(
        (item) => item.uploadedAt && dublinDate(item.uploadedAt) === today,
      ).length,
      oldestInQueueDays: oldest ? Math.floor((now.getTime() - oldest.getTime()) / dayMs) : 0,
      activeReviewers,
    },
    records: documents.map((item) => {
      const subcontractor = names.subcontractors.get(item.subcontractorId.toString());
      const worker = item.workerId ? names.workers.get(item.workerId.toString()) : undefined;
      return {
        documentId: item._id.toString(),
        requirementName: item.requirementName,
        fileName: item.fileName,
        ownerType: item.ownerType,
        subcontractorName: subcontractor?.name ?? "Unknown subcontractor",
        workerName: worker?.name ?? null,
        industry: worker?.industry ?? subcontractor?.industry ?? "",
        status: item.status as "awaiting_review" | "accepted" | "rejected",
        submittedAt: item.uploadedAt?.toISOString() ?? null,
        reviewedAt: item.reviewedAt?.toISOString() ?? null,
      };
    }),
  };
}

type HistoryEntry = {
  action: "submitted" | "accepted" | "rejected" | "metadata_updated";
  at: string;
  actorName: string;
  documentId: string;
  fileName: string;
  reason: string;
  note: string;
  expiryDate: string;
  noExpiry: boolean;
};

export async function getEvidenceDocument(organizationId: string, documentId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:read");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(documentId))
    return { allowed: false as const, reason: "not_found" as const };
  const detail = await loadEvidenceDetail(access.organizationId, documentId);
  if (!detail) return { allowed: false as const, reason: "not_found" as const };
  return {
    allowed: true as const,
    canReview: access.role === "contractor_admin" || access.role === "contractor_reviewer",
    ...detail,
  };
}

export async function loadEvidenceDetail(
  organizationId: string,
  documentId: string,
  portalViewer?: string,
) {
  const document = await repository.findReviewableDocument(organizationId, documentId);
  if (!document) return null;

  const workerId = document.workerId?.toString() ?? null;
  const [[subcontractors, workers], related] = await Promise.all([
    repository.findOwnerNames(
      organizationId,
      [document.subcontractorId.toString()],
      workerId ? [workerId] : [],
    ),
    repository.findDocumentHistory(
      organizationId,
      document.subcontractorId.toString(),
      document.requirementId.toString(),
      workerId,
    ),
  ]);
  const subcontractor = subcontractors[0];
  const worker = workers[0];
  const actorIds = new Set<string>();
  if (document.reviewedBy) actorIds.add(document.reviewedBy.toString());
  for (const item of related)
    for (const event of item.reviewHistory ?? []) actorIds.add(event.actorId.toString());
  const users = new Map(
    (await repository.findUserNames([...actorIds])).map((user) => [user._id.toString(), user.name]),
  );
  const submitter = worker?.name ?? subcontractor?.name ?? "Subcontractor";
  const actorName = (id: Types.ObjectId, byPortal?: boolean | null) => {
    if (portalViewer && !byPortal) return portalViewer;
    const name = users.get(id.toString()) ?? "Former team member";
    return byPortal && !portalViewer ? `${name} (subcontractor)` : name;
  };

  const history: HistoryEntry[] = [];
  for (const item of related) {
    const base = { documentId: item._id.toString(), fileName: item.fileName };
    if (item.uploadedAt)
      history.push({
        ...base,
        action: "submitted",
        at: item.uploadedAt.toISOString(),
        actorName: submitter,
        reason: "",
        note: "",
        expiryDate: "",
        noExpiry: false,
      });
    for (const event of item.reviewHistory ?? [])
      history.push({
        ...base,
        action: event.action,
        at: event.at.toISOString(),
        actorName: actorName(event.actorId, event.byPortal),
        reason: event.reason ?? "",
        note: portalViewer && !event.byPortal ? "" : (event.note ?? ""),
        expiryDate: event.expiryDate ?? "",
        noExpiry: Boolean(event.noExpiry),
      });
  }
  history.sort((left, right) => right.at.localeCompare(left.at));

  return {
    document: {
      id: document._id.toString(),
      requirementName: document.requirementName,
      fileName: document.fileName,
      contentType: document.contentType,
      size: document.size,
      ownerType: document.ownerType,
      subcontractorId: document.subcontractorId.toString(),
      subcontractorName: subcontractor?.name ?? "Unknown subcontractor",
      workerId,
      workerName: worker?.name ?? null,
      industry: worker?.industry ?? subcontractor?.industry ?? "",
      status: document.status as "awaiting_review" | "accepted" | "rejected",
      evidenceStatus: resolveEvidenceStatus(document),
      submittedAt: document.uploadedAt?.toISOString() ?? null,
      issuer: document.issuer ?? "",
      certificateNumber: document.certificateNumber ?? "",
      issueDate: document.issueDate ?? "",
      expiryDate: document.expiryDate ?? "",
      noExpiry: Boolean(document.noExpiry),
      rejectionReason: document.rejectionReason ?? "",
      reviewerName: document.reviewedBy
        ? actorName(document.reviewedBy, document.reviewedByPortal)
        : null,
      reviewedAt: document.reviewedAt?.toISOString() ?? null,
    },
    history,
  };
}

async function reviewerSession() {
  const auth = await requireSession();
  return auth.authenticated ? auth.user.id : null;
}

export async function reviewEvidenceDocument(
  organizationId: string,
  documentId: string,
  input: ReviewDecisionInput,
) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:review");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(documentId))
    return { allowed: false as const, reason: "not_found" as const };
  const reviewerId = await reviewerSession();
  if (!reviewerId) return { allowed: false as const, reason: "unauthenticated" as const };

  return decideEvidenceDocument(access.organizationId, documentId, reviewerId, input);
}

export async function decideEvidenceDocument(
  organizationId: string,
  documentId: string,
  reviewerId: string,
  input: ReviewDecisionInput,
  byPortal = false,
) {
  const at = new Date();
  const actorId = new Types.ObjectId(reviewerId);
  const updated =
    input.decision === "accepted"
      ? await repository.recordReviewDecision(
          organizationId,
          documentId,
          {
            status: "accepted",
            issuer: input.issuer,
            certificateNumber: input.certificateNumber,
            issueDate: input.issueDate,
            expiryDate: input.noExpiry ? "" : input.expiryDate,
            noExpiry: input.noExpiry,
            rejectionReason: "",
            reviewedBy: actorId,
            reviewedByPortal: byPortal,
            reviewedAt: at,
          },
          {
            action: "accepted",
            actorId,
            byPortal,
            note: input.note,
            expiryDate: input.noExpiry ? "" : input.expiryDate,
            noExpiry: input.noExpiry,
            at,
          },
        )
      : await repository.recordReviewDecision(
          organizationId,
          documentId,
          {
            status: "rejected",
            rejectionReason: input.reason,
            reviewedBy: actorId,
            reviewedByPortal: byPortal,
            reviewedAt: at,
          },
          { action: "rejected", actorId, byPortal, reason: input.reason, note: input.note, at },
        );
  if (updated) {
    await recordAuditEvent({
      action: input.decision === "accepted" ? "document.accepted" : "document.rejected",
      actorType: "user",
      actorUserId: reviewerId,
      organizationId: organizationId,
      targetType: "document",
      targetId: documentId,
      occurredAt: at,
    });
    return { allowed: true as const, status: updated.status };
  }
  if (await repository.findReviewableDocument(organizationId, documentId))
    return { allowed: false as const, reason: "already_decided" as const };
  return { allowed: false as const, reason: "not_found" as const };
}

export async function updateEvidenceDocumentMetadata(
  organizationId: string,
  documentId: string,
  input: DocumentMetadataInput,
) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:review");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(documentId))
    return { allowed: false as const, reason: "not_found" as const };
  const reviewerId = await reviewerSession();
  if (!reviewerId) return { allowed: false as const, reason: "unauthenticated" as const };
  const existing = await repository.findReviewableDocument(access.organizationId, documentId);
  if (!existing || existing.status === "rejected")
    return { allowed: false as const, reason: "not_found" as const };
  if (existing.status === "accepted" && !input.noExpiry && !input.expiryDate)
    return { allowed: false as const, reason: "expiry_required" as const };
  if (
    !input.noExpiry &&
    input.expiryDate &&
    input.expiryDate !== existing.expiryDate &&
    input.expiryDate < businessToday()
  )
    return { allowed: false as const, reason: "expiry_in_past" as const };

  const expiryDate = input.noExpiry ? "" : input.expiryDate;
  const updated = await repository.updateDocumentMetadata(
    access.organizationId,
    documentId,
    {
      issuer: input.issuer,
      certificateNumber: input.certificateNumber,
      issueDate: input.issueDate,
      expiryDate,
      noExpiry: input.noExpiry,
    },
    {
      action: "metadata_updated",
      actorId: new Types.ObjectId(reviewerId),
      note: input.note,
      expiryDate,
      noExpiry: input.noExpiry,
      at: new Date(),
    },
  );
  if (!updated) return { allowed: false as const, reason: "not_found" as const };
  await recordAuditEvent({
    action: "document.details_updated",
    actorType: "user",
    actorUserId: reviewerId,
    organizationId: access.organizationId,
    targetType: "document",
    targetId: documentId,
  });
  return { allowed: true as const };
}

export async function checkEvidencePreview(organizationId: string, documentId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:read");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(documentId))
    return { allowed: false as const, reason: "not_found" as const };
  const document = await repository.findDownloadableDocument(access.organizationId, documentId);
  if (!document) return { allowed: false as const, reason: "not_found" as const };
  const file = await getPrivateDocumentDetails(access.organizationId, documentId);
  if (!file) return { allowed: false as const, reason: "not_found" as const };
  return { allowed: true as const, size: file.size, contentType: document.contentType };
}

export async function openEvidencePreview(organizationId: string, documentId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:read");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(documentId))
    return { allowed: false as const, reason: "not_found" as const };
  const document = await repository.findDownloadableDocument(access.organizationId, documentId);
  if (!document) return { allowed: false as const, reason: "not_found" as const };
  const file = await readPrivateDocument(access.organizationId, documentId);
  if (!file) return { allowed: false as const, reason: "not_found" as const };
  return { allowed: true as const, ...file, contentType: document.contentType };
}

export async function checkStoredPreview(organizationId: string, documentId: string) {
  const document = await repository.findDownloadableDocument(organizationId, documentId);
  if (!document) return null;
  const file = await getPrivateDocumentDetails(organizationId, documentId);
  return file ? { size: file.size, contentType: document.contentType } : null;
}

export async function openStoredPreview(organizationId: string, documentId: string) {
  const document = await repository.findDownloadableDocument(organizationId, documentId);
  if (!document) return null;
  const file = await readPrivateDocument(organizationId, documentId);
  return file ? { ...file, contentType: document.contentType } : null;
}

export async function createStoredDownloadUrl(organizationId: string, documentId: string) {
  const document = await repository.findDownloadableDocument(organizationId, documentId);
  return document ? createPrivateDownloadUrl(organizationId, documentId, document.fileName) : null;
}

export const evidenceStatusOrder: EvidenceStatus[] = [
  "missing",
  "requested",
  "awaiting_review",
  "accepted",
  "rejected",
  "expiring",
  "expired",
];

export type DashboardActivityKind =
  "request" | "upload" | "accepted" | "rejected" | "reminder" | "expired";
export type AttentionKind = "expired" | "expiring" | "awaiting_review" | "missing";

const activityWindowDays = 7;
const recentActivityDays = 30;
const listLimit = 6;
const tradeLimit = 5;

function joinNames(names: string[]) {
  if (names.length <= 2) return names.join(" and ");
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

export async function getWorkspaceDashboard(organizationId: string, now = new Date()) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:read");
  if (!access.allowed) return access;
  const today = dublinDate(now);
  const since = new Date(`${addDays(today, -recentActivityDays)}T00:00:00Z`);
  const [{ records, subcontractors, workers, documents }, decisions, requests, reminders] =
    await Promise.all([
      loadEvidenceRows(access.organizationId, now),
      repository.findDecisionsSince(access.organizationId, since),
      repository.findRequestsSince(access.organizationId, since),
      repository.findRemindersSentSince(access.organizationId, since),
    ]);

  const active = new Set(subcontractors.map((item) => item._id.toString()));
  const rows = records.filter((row) => active.has(row.subcontractorId));
  const statusCounts = Object.fromEntries(
    evidenceStatusOrder.map((status) => [
      status,
      rows.filter((row) => row.status === status).length,
    ]),
  ) as Record<EvidenceStatus, number>;
  const dueLimit = addDays(today, dueSoonDays);

  const subcontractorNames = new Map<string, string>();
  const workerNames = new Map<string, string>();
  for (const row of records) {
    subcontractorNames.set(row.subcontractorId, row.subcontractorName);
    if (row.workerId && row.workerName) workerNames.set(row.workerId, row.workerName);
  }
  for (const item of subcontractors) subcontractorNames.set(item._id.toString(), item.name);
  for (const item of workers) workerNames.set(item._id.toString(), item.name);
  const subcontractorName = (id: unknown) =>
    subcontractorNames.get(String(id)) ?? "Unknown subcontractor";

  const decisionEvents = decisions.flatMap((document) =>
    document.reviewHistory
      .filter((event) => event.action === "accepted" || event.action === "rejected")
      .filter((event) => event.at >= since)
      .map((event) => ({
        document,
        action: event.action as "accepted" | "rejected",
        at: event.at,
      })),
  );
  const uploads = documents.filter(
    (document) => document.uploadedAt && document.uploadedAt >= since,
  );

  const days = Array.from({ length: activityWindowDays }, (_, index) => {
    const date = addDays(today, index - activityWindowDays + 1);
    return {
      date,
      uploads: uploads.filter((item) => dublinDate(item.uploadedAt!) === date).length,
      decisions: decisionEvents.filter((item) => dublinDate(item.at) === date).length,
    };
  });

  const byDocument = new Map(documents.map((document) => [document._id.toString(), document]));
  const reminderKeys = new Set<string>();
  const activity = [
    ...requests.map((request) => ({
      kind: "request" as DashboardActivityKind,
      subject: joinNames([...new Set(request.items.map((item) => item.requirementName))]),
      actorName: null as string | null,
      stage: null as number | null,
      subcontractorName: subcontractorName(request.subcontractorId),
      at: (request as { createdAt?: Date }).createdAt ?? since,
    })),
    ...uploads.map((document) => ({
      kind: "upload" as DashboardActivityKind,
      subject: document.requirementName,
      actorName: document.workerId
        ? (workerNames.get(document.workerId.toString()) ?? null)
        : subcontractorName(document.subcontractorId),
      stage: null,
      subcontractorName: subcontractorName(document.subcontractorId),
      at: document.uploadedAt!,
    })),
    ...decisionEvents.map((item) => ({
      kind: item.action as DashboardActivityKind,
      subject: item.document.requirementName,
      actorName: null,
      stage: null,
      subcontractorName: subcontractorName(item.document.subcontractorId),
      at: item.at,
    })),
    ...reminders.flatMap((reminder) => {
      const document = byDocument.get(reminder.documentId.toString());
      const key = `${reminder.documentId.toString()}:${reminder.stage}`;
      if (!document || !reminder.sentAt || reminderKeys.has(key)) return [];
      reminderKeys.add(key);
      return [
        {
          kind: "reminder" as DashboardActivityKind,
          subject: document.requirementName,
          actorName: null,
          stage: reminder.stage as number | null,
          subcontractorName: subcontractorName(document.subcontractorId),
          at: reminder.sentAt,
        },
      ];
    }),
    ...rows
      .filter(
        (row) =>
          row.status === "expired" &&
          row.expiryDate &&
          row.expiryDate >= addDays(today, -recentActivityDays),
      )
      .map((row) => ({
        kind: "expired" as DashboardActivityKind,
        subject: row.requirementName,
        actorName: null,
        stage: null,
        subcontractorName: row.subcontractorName,
        at: new Date(`${row.expiryDate}T00:00:00Z`),
      })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, listLimit)
    .map((item) => ({ ...item, at: item.at.toISOString() }));

  const attentionRow = (row: (typeof rows)[number], kind: AttentionKind, days: number | null) => ({
    kind,
    requirementName: row.requirementName,
    subcontractorId: row.subcontractorId,
    subcontractorName: row.subcontractorName,
    workerId: row.workerId,
    workerName: row.workerName,
    documentId: row.documentId,
    days,
  });
  const attention = [
    ...rows
      .filter((row) => row.status === "expired" && row.expiryDate)
      .map((row) => attentionRow(row, "expired", -daysUntil(row.expiryDate!, today)))
      .sort((a, b) => b.days! - a.days!),
    ...rows
      .filter((row) => row.status === "expiring" && row.expiryDate && row.expiryDate <= dueLimit)
      .map((row) => attentionRow(row, "expiring", daysUntil(row.expiryDate!, today)))
      .sort((a, b) => a.days! - b.days!),
    ...rows
      .filter((row) => row.status === "awaiting_review" && row.submittedAt)
      .map((row) =>
        attentionRow(
          row,
          "awaiting_review",
          daysUntil(today, dublinDate(new Date(row.submittedAt!))),
        ),
      )
      .sort((a, b) => b.days! - a.days!),
    ...rows
      .filter((row) => row.status === "missing")
      .map((row) => attentionRow(row, "missing", null)),
  ].slice(0, listLimit);

  const trades = new Map<string, number>();
  for (const row of rows)
    if (row.status === "missing" || row.status === "requested")
      trades.set(row.industry, (trades.get(row.industry) ?? 0) + 1);

  return {
    allowed: true as const,
    today,
    stats: {
      subcontractors: subcontractors.length,
      workers: workers.length,
      outstanding: statusCounts.missing + statusCounts.requested,
      awaitingReview: statusCounts.awaiting_review,
      expiringSoon: rows.filter(
        (row) => row.status === "expiring" && row.expiryDate && row.expiryDate <= dueLimit,
      ).length,
    },
    flow: {
      required: rows.length,
      requested: rows.length - statusCounts.missing,
      received: rows.filter((row) => row.documentId).length,
      awaitingReview: statusCounts.awaiting_review,
      accepted: statusCounts.accepted + statusCounts.expiring,
      rejected: statusCounts.rejected,
    },
    statusCounts,
    trades: [...trades]
      .map(([industry, count]) => ({ industry, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, tradeLimit),
    days,
    activity,
    attention,
  };
}

export type NotificationKind =
  | "upload"
  | "accepted"
  | "rejected"
  | "request_opened"
  | "request_submitted"
  | "request_expired"
  | "reminder"
  | "expired";

type NotificationTarget =
  | { type: "document"; documentId: string }
  | { type: "owner"; subcontractorId: string; workerId: string | null }
  | { type: "requests" };

const notificationDays = 30;
const notificationLimit = 100;

export async function listWorkspaceNotifications(organizationId: string, now = new Date()) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:read");
  if (!access.allowed) return access;
  const userId = await reviewerSession();
  if (!userId) return { allowed: false as const, reason: "unauthenticated" as const };
  const canManage = hasPermission(access.role, "documents:manage");
  const today = dublinDate(now);
  const since = new Date(`${addDays(today, -notificationDays)}T00:00:00Z`);
  const [{ records, documents }, decisions, requests, reminders] = await Promise.all([
    loadEvidenceRows(access.organizationId, now),
    repository.findDecisionsSince(access.organizationId, since),
    canManage
      ? repository.findRequestEventsSince(access.organizationId, since, now)
      : Promise.resolve([]),
    repository.findUserRemindersSince(access.organizationId, userId, since),
  ]);
  const actorIds = [
    ...new Set(
      decisions.flatMap((document) =>
        document.reviewHistory.map((event) => event.actorId?.toString()).filter(Boolean),
      ),
    ),
  ] as string[];
  const actors = new Map(
    (actorIds.length ? await repository.findUserNames(actorIds) : []).map((user) => [
      user._id.toString(),
      user.name,
    ]),
  );

  const subcontractorNames = new Map<string, string>();
  const workerNames = new Map<string, string>();
  for (const row of records) {
    subcontractorNames.set(row.subcontractorId, row.subcontractorName);
    if (row.workerId && row.workerName) workerNames.set(row.workerId, row.workerName);
  }
  const subcontractorName = (id: unknown) =>
    subcontractorNames.get(String(id)) ?? "Unknown subcontractor";
  const ownerName = (document: { subcontractorId: unknown; workerId?: unknown }) =>
    (document.workerId ? workerNames.get(String(document.workerId)) : undefined) ??
    subcontractorName(document.subcontractorId);
  const byDocument = new Map(documents.map((document) => [document._id.toString(), document]));

  const notifications: {
    id: string;
    kind: NotificationKind;
    title: string;
    detail: string;
    subcontractorName: string;
    at: Date;
    needsAction: boolean;
    target: NotificationTarget;
  }[] = [];

  for (const document of documents) {
    if (!document.uploadedAt || document.uploadedAt < since) continue;
    notifications.push({
      id: `upload:${document._id.toString()}`,
      kind: "upload",
      title: `${document.requirementName} uploaded by ${ownerName(document)}`,
      detail:
        document.status === "awaiting_review"
          ? "Waiting for a review decision"
          : "A review decision has been recorded",
      subcontractorName: subcontractorName(document.subcontractorId),
      at: document.uploadedAt,
      needsAction: document.status === "awaiting_review",
      target: { type: "document", documentId: document._id.toString() },
    });
  }

  for (const document of decisions) {
    for (const event of document.reviewHistory) {
      if ((event.action !== "accepted" && event.action !== "rejected") || event.at < since)
        continue;
      const actor =
        event.actorId?.toString() === userId
          ? "you"
          : (actors.get(event.actorId?.toString() ?? "") ?? "a reviewer");
      notifications.push({
        id: `${event.action}:${document._id.toString()}:${event.at.getTime()}`,
        kind: event.action,
        title: `${document.requirementName} ${event.action}`,
        detail:
          event.action === "rejected" && event.reason
            ? `Rejected by ${actor}: ${event.reason}`
            : `${event.action === "accepted" ? "Accepted" : "Rejected"} by ${actor}`,
        subcontractorName: subcontractorName(document.subcontractorId),
        at: event.at,
        needsAction: false,
        target: { type: "document", documentId: document._id.toString() },
      });
    }
  }

  for (const request of requests) {
    const names = joinNames([...new Set(request.items.map((item) => item.requirementName))]);
    const company = subcontractorName(request.subcontractorId);
    const id = request._id.toString();
    if (request.viewedAt && request.viewedAt >= since)
      notifications.push({
        id: `request_opened:${id}`,
        kind: "request_opened",
        title: "Upload link opened",
        detail: `${company} opened the request for ${names}`,
        subcontractorName: company,
        at: request.viewedAt,
        needsAction: false,
        target: { type: "requests" },
      });
    if (request.submittedAt && request.submittedAt >= since)
      notifications.push({
        id: `request_submitted:${id}`,
        kind: "request_submitted",
        title: "Requested documents submitted",
        detail: `${company} uploaded everything requested: ${names}`,
        subcontractorName: company,
        at: request.submittedAt,
        needsAction: false,
        target: { type: "requests" },
      });
    if (
      (request.status === "sent" || request.status === "viewed") &&
      request.expiresAt >= since &&
      request.expiresAt <= now
    )
      notifications.push({
        id: `request_expired:${id}`,
        kind: "request_expired",
        title: "Upload link expired",
        detail: `${company} did not finish uploading ${names}`,
        subcontractorName: company,
        at: request.expiresAt,
        needsAction: true,
        target: { type: "requests" },
      });
  }

  for (const reminder of reminders) {
    const document = byDocument.get(reminder.documentId.toString());
    if (!document || !reminder.sentAt) continue;
    notifications.push({
      id: `reminder:${reminder.documentId.toString()}:${reminder.expiryDate}:${reminder.stage}`,
      kind: "reminder",
      title: reminder.stage
        ? `Expires in ${reminder.stage} days: ${document.requirementName}`
        : `Expires today: ${document.requirementName}`,
      detail: `Expiry reminder emailed to you · ${ownerName(document)}`,
      subcontractorName: subcontractorName(document.subcontractorId),
      at: reminder.sentAt,
      needsAction: false,
      target: { type: "document", documentId: reminder.documentId.toString() },
    });
  }

  for (const row of records) {
    if (row.status !== "expired" || !row.expiryDate || !row.documentId) continue;
    if (row.expiryDate < addDays(today, -notificationDays)) continue;
    notifications.push({
      id: `expired:${row.documentId}`,
      kind: "expired",
      title: `${row.requirementName} expired`,
      detail: `A renewed document is needed from ${row.workerName ?? row.subcontractorName}`,
      subcontractorName: row.subcontractorName,
      at: new Date(`${row.expiryDate}T00:00:00Z`),
      needsAction: true,
      target: canManage
        ? { type: "owner", subcontractorId: row.subcontractorId, workerId: row.workerId }
        : { type: "document", documentId: row.documentId },
    });
  }

  return {
    allowed: true as const,
    canManage,
    notifications: notifications
      .sort((a, b) => b.at.getTime() - a.at.getTime())
      .slice(0, notificationLimit)
      .map((item) => ({ ...item, at: item.at.toISOString() })),
  };
}
