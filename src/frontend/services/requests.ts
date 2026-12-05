import { apiRequest, jsonBody } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/routes/api";

export type DocumentRequestStatus = "sent" | "viewed" | "submitted" | "revoked" | "expired";

export type DocumentRequestItem = {
  id: string;
  requirementId: string;
  requirementName: string;
  workerId: string | null;
  workerName: string | null;
  custom: boolean;
};

export type DocumentRequestRecord = {
  id: string;
  subcontractorId: string;
  subcontractorName: string;
  items: DocumentRequestItem[];
  recipientEmail: string;
  message: string;
  status: DocumentRequestStatus;
  sentAt: string | null;
  expiresAt: string;
  viewedAt: string | null;
  submittedAt: string | null;
  revokedAt: string | null;
};

export type NewDocumentRequest = {
  subcontractorId: string;
  items: { requirementId?: string; name?: string; workerId?: string }[];
  message: string;
  expiresInDays: 7 | 14 | 30;
};

export type IssuedRequestLink = {
  request: DocumentRequestRecord;
  uploadUrl: string;
  emailSent: boolean;
};

export async function listDocumentRequests(organizationId: string) {
  return apiRequest<{ requests: DocumentRequestRecord[] }>(
    apiRoutes.organization(organizationId).requests(),
  );
}

export async function createDocumentRequest(organizationId: string, input: NewDocumentRequest) {
  return apiRequest<IssuedRequestLink>(apiRoutes.organization(organizationId).requests(), {
    method: "POST",
    body: jsonBody(input),
  });
}

export async function reissueDocumentRequest(organizationId: string, requestId: string) {
  return apiRequest<IssuedRequestLink>(
    apiRoutes.organization(organizationId).reissueRequest(requestId),
    { method: "POST" },
  );
}

export async function revokeDocumentRequest(organizationId: string, requestId: string) {
  return apiRequest<{ request: DocumentRequestRecord }>(
    apiRoutes.organization(organizationId).revokeRequest(requestId),
    { method: "POST" },
  );
}
