import "server-only";

import { Types } from "mongoose";
import { recordAuditEvent } from "@/backend/modules/audit/service";
import * as industryRepository from "@/backend/modules/compliance/industry-repository";
import * as requestsRepository from "@/backend/modules/requests/repository";
import { issueDocumentRequest } from "@/backend/modules/requests/service";
import type { documentRequestInputSchema } from "@/backend/modules/requests/validation";
import { listPortalRequests } from "@/backend/modules/documents/service";
import { isDuplicateKeyError, normalizeName } from "@/backend/modules/shared/record-utils";
import * as subcontractorsRepository from "@/backend/modules/subcontractors/repository";
import * as workersRepository from "@/backend/modules/workers/repository";
import type { z } from "zod";
import type {
  portalWorkerInputSchema,
  portalWorkerUpdateSchema,
} from "@/backend/modules/records/validation";
import { industryOptions } from "@/shared/validations/industry";
import { listCurrentPortals } from "./service";

type WorkerInput = z.infer<typeof portalWorkerInputSchema>;
type WorkerUpdate = z.infer<typeof portalWorkerUpdateSchema>;

const maxPortalWorkers = 500;

const isAllowedIndustry = (industry: string, own: string) =>
  industry === own || industryOptions.some((option) => option.value === industry);

async function portalIndustries(organizationId: string, subcontractorId: string) {
  const subcontractor = await subcontractorsRepository.findSubcontractorIndustry(
    organizationId,
    subcontractorId,
  );
  const own = subcontractor?.industry;
  const options: { value: string; label: string }[] = industryOptions.map(({ value, label }) => ({
    value,
    label,
  }));
  if (own && !options.some((option) => option.value === own)) {
    const record = await industryRepository.findIndustryByValue(organizationId, own);
    options.push({ value: own, label: record?.name ?? own });
  }
  return { options, own: own ?? options[0]!.value };
}

async function resolvePortal(portalId: string) {
  const current = await listCurrentPortals();
  if (!current.authenticated)
    return { allowed: false as const, reason: "unauthenticated" as const };
  const portal = current.portals.find((item) => item.id === portalId);
  if (!portal) return { allowed: false as const, reason: "not_found" as const };
  return { allowed: true as const, portal, userId: current.userId };
}

export async function listPortalWorkers(portalId: string) {
  const context = await resolvePortal(portalId);
  if (!context.allowed) return context;
  const { organizationId, subcontractorId, organizationName, subcontractor } = context.portal;
  const [records, industries, requests, recipient] = await Promise.all([
    workersRepository.findPortalWorkers(organizationId, subcontractorId),
    portalIndustries(organizationId, subcontractorId),
    listPortalRequests(organizationId, subcontractorId),
    requestsRepository.findActiveSubcontractor(organizationId, subcontractorId),
  ]);
  const templates = await requestsRepository.findRequirementTemplates(organizationId, [
    ...new Set([
      ...(recipient ? [recipient.industry] : []),
      ...records.map((record) => record.industry),
    ]),
  ]);
  const items = requests.flatMap((request) =>
    request.items.map((item) => ({ ...item, closed: request.status === "expired" })),
  );
  const workerDocuments = (workerId: string) => {
    const own = items.filter((item) => item.workerId === workerId);
    return {
      requirements: own.length,
      toUpload: own.filter(
        (item) => !item.closed && (item.status === "outstanding" || item.status === "rejected"),
      ).length,
      awaiting: own.filter((item) => item.status === "awaiting_review").length,
      nearestExpiry:
        own
          .flatMap((item) =>
            item.status === "accepted" && item.expiryDate ? [String(item.expiryDate)] : [],
          )
          .sort()[0] ?? null,
      items: own.map((item) => ({
        id: item.id,
        documentId: item.documentId,
        name: item.requirementName,
        status:
          item.status === "outstanding"
            ? item.closed
              ? ("expired" as const)
              : ("requested" as const)
            : item.status,
      })),
    };
  };
  return {
    allowed: true as const,
    organizationName,
    company: {
      id: subcontractorId,
      name: subcontractor.name,
      email: recipient?.email ?? "",
      industry: recipient?.industry ?? industries.own,
    },
    templates: templates.map((template) => ({
      id: String(template._id),
      industry: template.industry,
      usedBy: 0,
      requirements: template.requirements.map((item) => ({
        id: String(item._id),
        name: item.name,
        scope: item.scope,
      })),
    })),
    industries: industries.options,
    defaultIndustry: industries.own,
    workers: records.map((record) => ({
      id: String(record._id),
      name: record.name,
      industry: record.industry,
      role: record.role,
      active: record.status === "active",
      addedByYou: Boolean(record.addedByPortal),
      shared: record.sharedWithCompany !== false,
      documents: workerDocuments(String(record._id)),
    })),
  };
}

export async function createPortalDocumentRequest(
  portalId: string,
  input: z.infer<typeof documentRequestInputSchema>,
) {
  const context = await resolvePortal(portalId);
  if (!context.allowed) return context;
  const { organizationId, subcontractorId } = context.portal;
  return issueDocumentRequest(organizationId, context.userId, {
    ...input,
    subcontractorId,
    recipientEmail: undefined,
  });
}

export async function createPortalWorker(portalId: string, input: WorkerInput) {
  const context = await resolvePortal(portalId);
  if (!context.allowed) return context;
  const { organizationId, subcontractorId } = context.portal;
  const [subcontractor, count] = await Promise.all([
    subcontractorsRepository.findSubcontractorIndustry(organizationId, subcontractorId),
    workersRepository.countPortalWorkers(organizationId, subcontractorId),
  ]);
  if (!subcontractor) return { allowed: false as const, reason: "not_found" as const };
  if (!isAllowedIndustry(input.industry, subcontractor.industry))
    return { allowed: false as const, reason: "invalid_industry" as const };
  if (count >= maxPortalWorkers) return { allowed: false as const, reason: "too_many" as const };
  try {
    await workersRepository.createWorkerRecord({
      name: input.name,
      normalizedName: normalizeName(input.name),
      role: input.role,
      industry: input.industry,
      organizationId,
      subcontractorId,
      addedByPortal: true,
      sharedWithCompany: false,
      createdBy: context.userId,
      updatedBy: context.userId,
    });
  } catch (error) {
    if (isDuplicateKeyError(error))
      return { allowed: false as const, reason: "duplicate" as const };
    throw error;
  }
  return { allowed: true as const };
}

export async function updatePortalWorker(portalId: string, workerId: string, input: WorkerUpdate) {
  const context = await resolvePortal(portalId);
  if (!context.allowed) return context;
  const { organizationId, subcontractorId } = context.portal;
  const worker = Types.ObjectId.isValid(workerId)
    ? await workersRepository.findOwnPortalWorker(organizationId, subcontractorId, workerId)
    : null;
  if (!worker) return { allowed: false as const, reason: "not_found" as const };

  const { shared, ...details } = input;
  if (details.industry) {
    const subcontractor = await subcontractorsRepository.findSubcontractorIndustry(
      organizationId,
      subcontractorId,
    );
    if (!subcontractor || !isAllowedIndustry(details.industry, subcontractor.industry))
      return { allowed: false as const, reason: "invalid_industry" as const };
  }
  const sharingChanged = shared !== undefined && shared !== (worker.sharedWithCompany !== false);
  if (sharingChanged) {
    if (!shared && (await workersRepository.isWorkerInUse(organizationId, workerId)))
      return { allowed: false as const, reason: "in_use" as const };
  }
  try {
    const result = await workersRepository.updateOwnPortalWorker(
      organizationId,
      subcontractorId,
      workerId,
      {
        ...details,
        ...(details.name ? { normalizedName: normalizeName(details.name) } : {}),
        ...(sharingChanged ? { sharedWithCompany: shared } : {}),
        updatedBy: context.userId,
      },
    );
    if (!result.matchedCount) return { allowed: false as const, reason: "not_found" as const };
  } catch (error) {
    if (isDuplicateKeyError(error))
      return { allowed: false as const, reason: "duplicate" as const };
    throw error;
  }
  if (sharingChanged)
    await recordAuditEvent({
      action: shared ? "portal.worker_shared" : "portal.worker_unshared",
      actorType: "user",
      actorUserId: context.userId,
      organizationId,
      targetType: "subcontractor",
      targetId: subcontractorId,
    });
  return { allowed: true as const };
}

export async function archivePortalWorker(portalId: string, workerId: string) {
  const context = await resolvePortal(portalId);
  if (!context.allowed) return context;
  const { organizationId, subcontractorId } = context.portal;
  if (!Types.ObjectId.isValid(workerId))
    return { allowed: false as const, reason: "not_found" as const };
  const result = await workersRepository.updateOwnPortalWorker(
    organizationId,
    subcontractorId,
    workerId,
    { status: "archived", updatedBy: context.userId },
  );
  return result.modifiedCount
    ? { allowed: true as const }
    : { allowed: false as const, reason: "not_found" as const };
}
