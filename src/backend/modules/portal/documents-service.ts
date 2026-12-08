import "server-only";

import { Types } from "mongoose";
import * as documentsRepository from "@/backend/modules/documents/repository";
import {
  checkStoredPreview,
  createStoredDownloadUrl,
  decideEvidenceDocument,
  loadEvidenceDetail,
  openStoredPreview,
} from "@/backend/modules/documents/service";
import type { reviewDecisionInputSchema } from "@/backend/modules/documents/validation";
import * as workersRepository from "@/backend/modules/workers/repository";
import type { z } from "zod";
import { listCurrentPortals } from "./service";

async function resolveWorkerDocument(portalId: string, documentId: string) {
  const current = await listCurrentPortals();
  if (!current.authenticated)
    return { allowed: false as const, reason: "unauthenticated" as const };
  const notFound = { allowed: false as const, reason: "not_found" as const };
  const portal = current.portals.find((item) => item.id === portalId);
  if (!portal || !Types.ObjectId.isValid(documentId)) return notFound;
  const { organizationId, subcontractorId, organizationName } = portal;
  const document = await documentsRepository.findReviewableDocument(organizationId, documentId);
  if (!document?.workerId || String(document.subcontractorId) !== subcontractorId) return notFound;
  const workers = await workersRepository.findWorkers({
    _id: document.workerId,
    organizationId,
    subcontractorId,
  });
  if (!workers.length) return notFound;
  return { allowed: true as const, organizationId, organizationName, userId: current.userId };
}

export async function getPortalDocument(portalId: string, documentId: string) {
  const context = await resolveWorkerDocument(portalId, documentId);
  if (!context.allowed) return context;
  const detail = await loadEvidenceDetail(
    context.organizationId,
    documentId,
    context.organizationName,
  );
  if (!detail) return { allowed: false as const, reason: "not_found" as const };
  return { allowed: true as const, canReview: true, ...detail };
}

export async function reviewPortalDocument(
  portalId: string,
  documentId: string,
  input: z.infer<typeof reviewDecisionInputSchema>,
) {
  const context = await resolveWorkerDocument(portalId, documentId);
  if (!context.allowed) return context;
  return decideEvidenceDocument(context.organizationId, documentId, context.userId, input, true);
}

export async function checkPortalPreview(portalId: string, documentId: string) {
  const context = await resolveWorkerDocument(portalId, documentId);
  return context.allowed ? checkStoredPreview(context.organizationId, documentId) : null;
}

export async function openPortalPreview(portalId: string, documentId: string) {
  const context = await resolveWorkerDocument(portalId, documentId);
  return context.allowed ? openStoredPreview(context.organizationId, documentId) : null;
}

export async function createPortalDownloadUrl(portalId: string, documentId: string) {
  const context = await resolveWorkerDocument(portalId, documentId);
  return context.allowed ? createStoredDownloadUrl(context.organizationId, documentId) : null;
}
