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

export type ReminderSlotState = "sent" | "failed" | "scheduled" | "not_sent";

export type ExpiryCalendarItem = {
  documentId: string;
  requirementName: string;
  subcontractorName: string;
  ownerName: string;
  expiryDate: string;
  status: EvidenceStatus;
  reminders: { stage: number; date: string; state: ReminderSlotState }[];
};

export type ExpiryHistoryEntry = {
  kind: "reminder" | "expired";
  stage: number | null;
  requirementName: string;
  subcontractorName: string;
  at: string;
};

export type ExpiryCalendar = {
  today: string;
  stats: { dueSoon: number; overdue: number; upcoming: number; noExpiry: number };
  items: ExpiryCalendarItem[];
  history: ExpiryHistoryEntry[];
};

export async function getExpiryCalendar(organizationId: string) {
  return apiRequest<ExpiryCalendar>(apiRoutes.organization(organizationId).expiryCalendar());
}

export type DashboardActivityKind =
  "request" | "upload" | "accepted" | "rejected" | "reminder" | "expired";
export type AttentionKind = "expired" | "expiring" | "awaiting_review" | "missing";

export type WorkspaceDashboard = {
  today: string;
  stats: {
    subcontractors: number;
    workers: number;
    outstanding: number;
    awaitingReview: number;
    expiringSoon: number;
  };
  flow: {
    required: number;
    requested: number;
    received: number;
    awaitingReview: number;
    accepted: number;
    rejected: number;
  };
  statusCounts: Record<EvidenceStatus, number>;
  trades: { industry: string; count: number }[];
  days: { date: string; uploads: number; decisions: number }[];
  activity: {
    kind: DashboardActivityKind;
    subject: string;
    actorName: string | null;
    stage: number | null;
    subcontractorName: string;
    at: string;
  }[];
  attention: {
    kind: AttentionKind;
    requirementName: string;
    subcontractorId: string;
    subcontractorName: string;
    workerId: string | null;
    workerName: string | null;
    documentId: string | null;
    days: number | null;
  }[];
};

export async function getWorkspaceDashboard(organizationId: string) {
  return apiRequest<WorkspaceDashboard>(apiRoutes.organization(organizationId).dashboard());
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

export type NotificationKind =
  | "upload"
  | "accepted"
  | "rejected"
  | "request_opened"
  | "request_submitted"
  | "request_expired"
  | "reminder"
  | "expired";

export type WorkspaceNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  detail: string;
  subcontractorName: string;
  at: string;
  needsAction: boolean;
  target:
    | { type: "document"; documentId: string }
    | { type: "owner"; subcontractorId: string; workerId: string | null }
    | { type: "requests" };
};

export type WorkspaceNotifications = {
  canManage: boolean;
  notifications: WorkspaceNotification[];
};

export async function listWorkspaceNotifications(organizationId: string) {
  return apiRequest<WorkspaceNotifications>(apiRoutes.organization(organizationId).notifications());
}

export async function getPortalEvidenceDocument(portalId: string, documentId: string) {
  return apiRequest<{
    document: EvidenceDocumentDetail;
    history: DocumentHistoryEntry[];
    canReview: boolean;
  }>(apiRoutes.portalDocument(portalId, documentId).detail());
}

export async function reviewPortalEvidenceDocument(
  portalId: string,
  documentId: string,
  decision: ReviewDecision,
) {
  return apiRequest<{ status: ReviewStatus }>(
    apiRoutes.portalDocument(portalId, documentId).review(),
    { method: "POST", body: jsonBody(decision) },
  );
}
