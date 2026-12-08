import "server-only";

import { Types } from "mongoose";
import type { z } from "zod";
import { requireSession } from "@/backend/auth/session";
import { createActionToken, hashActionToken } from "@/backend/auth/action-token";
import { sendTransactionalEmail } from "@/backend/integrations/email/mailer";
import { createDocumentRequestEmailTemplate } from "@/backend/integrations/email/transactional-templates";
import { connectDatabase } from "@/backend/database/mongoose";
import { recordAuditEvent } from "@/backend/modules/audit/service";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import { getServerEnv } from "@/config/env";
import type { DocumentRequestRecord } from "./model";
import * as repository from "./repository";
import type { documentRequestInputSchema } from "./validation";

type DocumentRequestInput = z.infer<typeof documentRequestInputSchema>;
type StoredRequest = DocumentRequestRecord & { _id: Types.ObjectId };
type StoredItem = StoredRequest["items"][number] & { _id: Types.ObjectId };
type NameMaps = { subcontractors: Map<string, string>; workers: Map<string, string> };

const dayMs = 24 * 60 * 60 * 1000;

export type DocumentRequestStatus = "sent" | "viewed" | "submitted" | "revoked" | "expired";

export function resolveRequestStatus(
  request: Pick<DocumentRequestRecord, "status" | "expiresAt">,
  now = new Date(),
): DocumentRequestStatus {
  if (request.status === "submitted" || request.status === "revoked") return request.status;
  return request.expiresAt.getTime() <= now.getTime() ? "expired" : request.status;
}

function serializeItems(request: StoredRequest, workers: Map<string, string>) {
  return (request.items as StoredItem[]).map((item) => ({
    id: item._id.toString(),
    requirementId: item.requirementId.toString(),
    requirementName: item.requirementName,
    workerId: item.workerId?.toString() ?? null,
    workerName: item.workerId ? (workers.get(item.workerId.toString()) ?? null) : null,
    custom: item.custom ?? false,
  }));
}

function serialize(request: StoredRequest, names: NameMaps) {
  return {
    id: request._id.toString(),
    subcontractorId: request.subcontractorId.toString(),
    subcontractorName: names.subcontractors.get(request.subcontractorId.toString()) ?? "",
    items: serializeItems(request, names.workers),
    recipientEmail: request.recipientEmail,
    message: request.message ?? "",
    status: resolveRequestStatus(request),
    sentAt: (request as { createdAt?: Date }).createdAt?.toISOString() ?? null,
    expiresAt: request.expiresAt.toISOString(),
    viewedAt: request.viewedAt?.toISOString() ?? null,
    submittedAt: request.submittedAt?.toISOString() ?? null,
    revokedAt: request.revokedAt?.toISOString() ?? null,
  };
}

async function loadNames(organizationId: string, requests: StoredRequest[]): Promise<NameMaps> {
  const subcontractorIds = [...new Set(requests.map((item) => item.subcontractorId.toString()))];
  const workerIds = [
    ...new Set(
      requests.flatMap((request) =>
        request.items.flatMap((item) => (item.workerId ? [item.workerId.toString()] : [])),
      ),
    ),
  ];
  const [subcontractors, workers] = await Promise.all([
    subcontractorIds.length
      ? repository.findSubcontractorNames(organizationId, subcontractorIds)
      : [],
    workerIds.length ? repository.findWorkerNames(organizationId, workerIds) : [],
  ]);
  return {
    subcontractors: new Map(subcontractors.map((item) => [item._id.toString(), item.name])),
    workers: new Map(workers.map((item) => [item._id.toString(), item.name])),
  };
}

function issueUploadLink(expiresInDays?: number) {
  const env = getServerEnv();
  const token = createActionToken();
  const tokenHash = hashActionToken(token);
  if (!tokenHash) throw new Error("Upload link generation failed.");
  const uploadUrl = new URL(`/upload/${token}`, env.APP_URL).toString();
  const expiresAt = new Date(Date.now() + (expiresInDays ?? env.REQUEST_LINK_TTL_DAYS) * dayMs);
  return { tokenHash, uploadUrl, expiresAt };
}

async function emailUploadLink(
  organizationId: string,
  request: StoredRequest,
  names: NameMaps,
  uploadUrl: string,
): Promise<boolean> {
  try {
    const organization = await repository.findOrganizationName(organizationId);
    if (!organization) return false;
    const content = createDocumentRequestEmailTemplate({
      organizationName: organization.name,
      subcontractorName: names.subcontractors.get(request.subcontractorId.toString()) ?? "",
      documents: serializeItems(request, names.workers).map((item) =>
        item.workerName ? `${item.requirementName} (${item.workerName})` : item.requirementName,
      ),
      message: request.message ?? "",
      uploadUrl,
      expiresAt: request.expiresAt,
    });
    await sendTransactionalEmail({
      to: request.recipientEmail,
      subject: `Documents requested by ${organization.name}`,
      ...content,
    });
    return true;
  } catch {
    return false;
  }
}

export async function createDocumentRequest(organizationId: string, input: DocumentRequestInput) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:manage");
  if (!access.allowed) return access;
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  return issueDocumentRequest(access.organizationId, auth.user.id, input);
}

export async function issueDocumentRequest(
  organizationId: string,
  userId: string,
  input: DocumentRequestInput,
) {
  const subcontractor = await repository.findActiveSubcontractor(
    organizationId,
    input.subcontractorId,
  );
  if (!subcontractor) return { allowed: false as const, reason: "not_found" as const };

  const workerIds = [
    ...new Set(input.items.flatMap((item) => (item.workerId ? [item.workerId] : []))),
  ];
  const workers = workerIds.length
    ? await repository.findActiveWorkers(organizationId, input.subcontractorId, workerIds)
    : [];
  if (workers.length !== workerIds.length)
    return { allowed: false as const, reason: "not_found" as const };
  const workerById = new Map(workers.map((worker) => [worker._id.toString(), worker]));

  const industries = [
    ...new Set([subcontractor.industry, ...workers.map((worker) => worker.industry)]),
  ];
  const templates = await repository.findRequirementTemplates(organizationId, industries);
  const requirementsByIndustry = new Map(
    templates.map((template) => [
      template.industry,
      new Map(template.requirements.map((item) => [item._id.toString(), item])),
    ]),
  );

  const items: Record<string, unknown>[] = [];
  for (const item of input.items) {
    const worker = item.workerId ? workerById.get(item.workerId) : undefined;
    if (item.name) {
      items.push({
        requirementId: new Types.ObjectId(),
        requirementName: item.name,
        ...(worker ? { workerId: worker._id } : {}),
        custom: true,
      });
      continue;
    }
    const industry = worker ? worker.industry : subcontractor.industry;
    const requirement = requirementsByIndustry.get(industry)?.get(item.requirementId!);
    if (!requirement || requirement.scope !== (worker ? "worker" : "company"))
      return { allowed: false as const, reason: "requirement_not_found" as const };
    items.push({
      requirementId: requirement._id,
      requirementName: requirement.name,
      ...(worker ? { workerId: worker._id } : {}),
      custom: false,
    });
  }

  const link = issueUploadLink(input.expiresInDays);
  const created = await repository.createDocumentRequestRecord({
    organizationId: new Types.ObjectId(organizationId),
    subcontractorId: subcontractor._id,
    items,
    recipientEmail: input.recipientEmail ?? subcontractor.email,
    message: input.message,
    status: "sent",
    tokenHash: link.tokenHash,
    expiresAt: link.expiresAt,
    createdBy: userId,
    updatedBy: userId,
  });
  const record = created.toObject() as StoredRequest;
  await recordAuditEvent({
    action: "request.created",
    actorType: "user",
    actorUserId: userId,
    organizationId: organizationId,
    targetType: "document_request",
    targetId: record._id,
  });
  const names: NameMaps = {
    subcontractors: new Map([[subcontractor._id.toString(), subcontractor.name]]),
    workers: new Map(workers.map((worker) => [worker._id.toString(), worker.name])),
  };
  const emailSent = await emailUploadLink(organizationId, record, names, link.uploadUrl);
  return {
    allowed: true as const,
    record: serialize(record, names),
    uploadUrl: link.uploadUrl,
    emailSent,
  };
}

export async function listDocumentRequests(organizationId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:read");
  if (!access.allowed) return access;
  const requests = (await repository.findDocumentRequests(
    access.organizationId,
  )) as StoredRequest[];
  const names = await loadNames(access.organizationId, requests);
  return {
    allowed: true as const,
    records: requests.map((request) => serialize(request, names)),
  };
}

export async function getDocumentRequest(organizationId: string, requestId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:read");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(requestId))
    return { allowed: false as const, reason: "not_found" as const };
  const request = (await repository.findDocumentRequest(
    access.organizationId,
    requestId,
  )) as StoredRequest | null;
  if (!request) return { allowed: false as const, reason: "not_found" as const };
  return {
    allowed: true as const,
    record: serialize(request, await loadNames(access.organizationId, [request])),
  };
}

export async function revokeDocumentRequest(organizationId: string, requestId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:manage");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(requestId))
    return { allowed: false as const, reason: "not_found" as const };
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const request = (await repository.revokeDocumentRequestRecord(
    access.organizationId,
    requestId,
    auth.user.id,
  )) as StoredRequest | null;
  if (!request) return { allowed: false as const, reason: "not_found" as const };
  await recordAuditEvent({
    action: "request.revoked",
    actorType: "user",
    actorUserId: auth.user.id,
    organizationId: access.organizationId,
    targetType: "document_request",
    targetId: request._id,
  });
  return {
    allowed: true as const,
    record: serialize(request, await loadNames(access.organizationId, [request])),
  };
}

export async function reissueDocumentRequestLink(organizationId: string, requestId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:manage");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(requestId))
    return { allowed: false as const, reason: "not_found" as const };
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const link = issueUploadLink();
  const request = (await repository.reissueDocumentRequestRecord(access.organizationId, requestId, {
    tokenHash: link.tokenHash,
    expiresAt: link.expiresAt,
    actorId: auth.user.id,
  })) as StoredRequest | null;
  if (!request) return { allowed: false as const, reason: "not_found" as const };
  await recordAuditEvent({
    action: "request.link_reissued",
    actorType: "user",
    actorUserId: auth.user.id,
    organizationId: access.organizationId,
    targetType: "document_request",
    targetId: request._id,
  });
  const names = await loadNames(access.organizationId, [request]);
  const emailSent = await emailUploadLink(access.organizationId, request, names, link.uploadUrl);
  return {
    allowed: true as const,
    record: serialize(request, names),
    uploadUrl: link.uploadUrl,
    emailSent,
  };
}

export type PortalUploadSource = {
  organizationId: string;
  subcontractorId: string;
  requestId: string;
  userId: string;
};

export type UploadSource = string | PortalUploadSource;

export async function findOpenUploadLinkRequest(source: UploadSource) {
  const tokenHash = typeof source === "string" ? hashActionToken(source) : null;
  if (typeof source === "string" && !tokenHash)
    return { allowed: false as const, reason: "invalid" as const };
  await connectDatabase();
  const request = (await (typeof source === "string"
    ? repository.findDocumentRequestByTokenHash(tokenHash!)
    : repository.findSubcontractorRequest(
        source.organizationId,
        source.subcontractorId,
        source.requestId,
      ))) as StoredRequest | null;
  if (!request) return { allowed: false as const, reason: "invalid" as const };
  const status = resolveRequestStatus(request);
  if (status === "revoked" || status === "expired")
    return { allowed: false as const, reason: status };
  return { allowed: true as const, request, status };
}

export async function recordRequestSubmission(organizationId: string, requestId: string) {
  await repository.markDocumentRequestSubmitted(organizationId, requestId);
}

export async function listSubcontractorRequests(
  organizationId: string,
  subcontractorId: string,
) {
  const requests = (await repository.findSubcontractorRequests(
    organizationId,
    subcontractorId,
  )) as StoredRequest[];
  const names = await loadNames(organizationId, requests);
  return requests.map((request) => ({
    id: request._id.toString(),
    status: resolveRequestStatus(request),
    sentAt: (request as { createdAt?: Date }).createdAt?.toISOString() ?? null,
    expiresAt: request.expiresAt.toISOString(),
    items: serializeItems(request, names.workers),
  }));
}

export async function resolveUploadLink(source: UploadSource) {
  const link = await findOpenUploadLinkRequest(source);
  if (!link.allowed) return link;
  const { request, status } = link;
  if (request.status === "sent") await repository.markDocumentRequestViewed(request._id.toString());
  const names = await loadNames(request.organizationId.toString(), [request]);
  return {
    allowed: true as const,
    organizationId: request.organizationId.toString(),
    request: {
      id: request._id.toString(),
      subcontractorName: names.subcontractors.get(request.subcontractorId.toString()) ?? "",
      message: request.message ?? "",
      items: serializeItems(request, names.workers).map((item) => ({
        id: item.id,
        requirementName: item.requirementName,
        workerName: item.workerName,
      })),
      expiresAt: request.expiresAt.toISOString(),
      submitted: status === "submitted",
    },
  };
}
