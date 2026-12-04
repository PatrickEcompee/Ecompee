import { apiRequest, jsonBody } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/routes/api";

export type EvidenceStatus =
  "missing" | "requested" | "awaiting_review" | "accepted" | "rejected" | "expiring" | "expired";

export type ReviewStatus = "awaiting_review" | "accepted" | "rejected";

export type EvidenceLibraryRecord = {
  key: string;
  documentId: string | null;
  requirementName: string;
  fileName: string | null;
  ownerType: "company" | "worker";
  subcontractorId: string;
  subcontractorName: string;
  workerId: string | null;
  workerName: string | null;
  industry: string;
  status: EvidenceStatus;
  submittedAt: string | null;
  expiryDate: string | null;
  noExpiry: boolean;
};

export type ReviewQueueRecord = {
  documentId: string;
  requirementName: string;
  fileName: string;
  ownerType: "company" | "worker";
  subcontractorName: string;
  workerName: string | null;
  industry: string;
  status: ReviewStatus;
  submittedAt: string | null;
  reviewedAt: string | null;
};

export type ReviewQueueStats = {
  awaitingReview: number;
  submittedToday: number;
  oldestInQueueDays: number;
  activeReviewers: number;
};

export type EvidenceDocumentDetail = {
  id: string;
  requirementName: string;
  fileName: string;
  contentType: string;
  size: number;
  ownerType: "company" | "worker";
  subcontractorId: string;
  subcontractorName: string;
  workerId: string | null;
  workerName: string | null;
  industry: string;
  status: ReviewStatus;
  evidenceStatus: EvidenceStatus;
  submittedAt: string | null;
  issuer: string;
  certificateNumber: string;
  issueDate: string;
  expiryDate: string;
  noExpiry: boolean;
  rejectionReason: string;
  reviewerName: string | null;
  reviewedAt: string | null;
};

export type DocumentHistoryEntry = {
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

export type DocumentMetadata = {
  issuer: string;
  certificateNumber: string;
  issueDate: string;
  expiryDate: string;
  noExpiry: boolean;
};

export type ReviewDecision =
  | ({ decision: "accepted"; note: string } & DocumentMetadata)
  | { decision: "rejected"; reason: string; note: string };

export async function listEvidenceLibrary(organizationId: string) {
  return apiRequest<{ documents: EvidenceLibraryRecord[] }>(
    apiRoutes.organization(organizationId).documents(),
  );
}

export async function listReviewQueue(organizationId: string) {
  return apiRequest<{ documents: ReviewQueueRecord[]; stats: ReviewQueueStats }>(
    apiRoutes.organization(organizationId).reviewQueue(),
  );
}

export async function getEvidenceDocument(organizationId: string, documentId: string) {
  return apiRequest<{
    document: EvidenceDocumentDetail;
    history: DocumentHistoryEntry[];
    canReview: boolean;
  }>(apiRoutes.organization(organizationId).document(documentId));
}

export async function reviewEvidenceDocument(
  organizationId: string,
  documentId: string,
  decision: ReviewDecision,
) {
  return apiRequest<{ status: ReviewStatus }>(
    apiRoutes.organization(organizationId).documentReview(documentId),
    { method: "POST", body: jsonBody(decision) },
  );
}

export async function updateEvidenceDocumentMetadata(
  organizationId: string,
  documentId: string,
  metadata: DocumentMetadata & { note: string },
) {
  return apiRequest<{ updated: boolean }>(
    apiRoutes.organization(organizationId).document(documentId),
    { method: "PATCH", body: jsonBody(metadata) },
  );
}

export function documentPreviewUrl(organizationId: string, documentId: string) {
  return apiRoutes.organization(organizationId).documentPreview(documentId);
}

export function documentDownloadUrl(organizationId: string, documentId: string) {
  return apiRoutes.organization(organizationId).documentDownload(documentId);
}
