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
  recordRequestSubmission,
  resolveUploadLink,
} from "@/backend/modules/requests/service";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import {
  matchesFileSignature,
  maxUploadBytes,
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

export async function getUploadLinkRequest(token: string) {
  const link = await resolveUploadLink(token);
  if (!link.allowed) return link;
  const documents = await repository.findRequestItemDocuments(link.organizationId, link.request.id);
  const latest = new Map<
    string,
    { status: string; fileName: string; uploadedAt?: Date | null; rejectionReason?: string | null }
  >();
  for (const document of documents) {
    const key = document.requestItemId.toString();
    if (!latest.has(key)) latest.set(key, document);
  }
  return {
    allowed: true as const,
    request: {
      ...link.request,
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

export async function beginEvidenceUpload(token: string, input: BeginUploadInput) {
  const link = await findOpenUploadLinkRequest(token);
  if (!link.allowed) return link;
  const { request } = link;
  const item = (request.items as RequestItem[]).find(
    (entry) => entry._id.toString() === input.itemId,
  );
  if (!item) return { allowed: false as const, reason: "requirement_not_requested" as const };

  const declaration = validateUploadDeclaration(input);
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

export async function completeEvidenceUpload(token: string, documentId: string) {
  const link = await findOpenUploadLinkRequest(token);
  if (!link.allowed) return link;
  if (!Types.ObjectId.isValid(documentId))
    return { allowed: false as const, reason: "not_found" as const };
  const organizationId = link.request.organizationId.toString();
  const requestId = link.request._id.toString();
  const document = await repository.findUploadingDocument(organizationId, requestId, documentId);
  if (!document) return { allowed: false as const, reason: "not_found" as const };

  const stored = await getPrivateDocumentDetails(organizationId, documentId);
  if (!stored) return { allowed: false as const, reason: "upload_missing" as const };

  const valid =
    stored.size === document.size &&
    stored.size <= maxUploadBytes &&
    stored.contentType === document.contentType &&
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

async function loadNames(organizationId: string, documents: ReviewableDocument[]) {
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
  const [documents, [subcontractors, workers], templates, requests] = await Promise.all([
    repository.findReviewableDocuments(access.organizationId),
    repository.findActiveOwners(access.organizationId),
    repository.findOrganizationTemplates(access.organizationId),
    repository.findOpenRequests(access.organizationId),
  ]);
  const names = await loadNames(access.organizationId, documents);
  for (const item of subcontractors) names.subcontractors.set(item._id.toString(), item);
  for (const item of workers) names.workers.set(item._id.toString(), item);

  const now = new Date();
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

  return { allowed: true as const, records: [...rows.values()] };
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
  const document = await repository.findReviewableDocument(access.organizationId, documentId);
  if (!document) return { allowed: false as const, reason: "not_found" as const };

  const workerId = document.workerId?.toString() ?? null;
  const [[subcontractors, workers], related] = await Promise.all([
    repository.findOwnerNames(
      access.organizationId,
      [document.subcontractorId.toString()],
      workerId ? [workerId] : [],
    ),
    repository.findDocumentHistory(
      access.organizationId,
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
        actorName: users.get(event.actorId.toString()) ?? "Former team member",
        reason: event.reason ?? "",
        note: event.note ?? "",
        expiryDate: event.expiryDate ?? "",
        noExpiry: Boolean(event.noExpiry),
      });
  }
  history.sort((left, right) => right.at.localeCompare(left.at));

  return {
    allowed: true as const,
    canReview: access.role === "contractor_admin" || access.role === "contractor_reviewer",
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
        ? (users.get(document.reviewedBy.toString()) ?? "Former team member")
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

  const at = new Date();
  const actorId = new Types.ObjectId(reviewerId);
  const updated =
    input.decision === "accepted"
      ? await repository.recordReviewDecision(
          access.organizationId,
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
            reviewedAt: at,
          },
          {
            action: "accepted",
            actorId,
            note: input.note,
            expiryDate: input.noExpiry ? "" : input.expiryDate,
            noExpiry: input.noExpiry,
            at,
          },
        )
      : await repository.recordReviewDecision(
          access.organizationId,
          documentId,
          {
            status: "rejected",
            rejectionReason: input.reason,
            reviewedBy: actorId,
            reviewedAt: at,
          },
          { action: "rejected", actorId, reason: input.reason, note: input.note, at },
        );
  if (updated) return { allowed: true as const, status: updated.status };
  if (await repository.findReviewableDocument(access.organizationId, documentId))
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
