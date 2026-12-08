import { ApiClientError, apiFetch, apiRequest, jsonBody } from "@/frontend/lib/api-client";
import type { UploadRules } from "@/shared/constants/uploads";
import { apiRoutes } from "@/shared/routes/api";

export type UploadItemStatus = "outstanding" | "awaiting_review" | "accepted" | "rejected";

export type UploadLinkItem = {
  id: string;
  requirementName: string;
  workerName: string | null;
  status: UploadItemStatus;
  fileName: string | null;
  uploadedAt: string | null;
  rejectionReason: string | null;
};

export type UploadLinkRequest = {
  id: string;
  subcontractorName: string;
  message: string;
  items: UploadLinkItem[];
  expiresAt: string;
  submitted: boolean;
  uploadRules: UploadRules;
};

export type UploadLinkState =
  { state: "open"; request: UploadLinkRequest } | { state: "expired" | "revoked" };

type UploadTarget = { token: string } | { portalRequestId: string };

const uploadRoutes = (target: UploadTarget) =>
  "token" in target
    ? apiRoutes.uploadLink(target.token)
    : apiRoutes.portalRequest(target.portalRequestId);

export async function getUploadLinkRequest(target: UploadTarget) {
  return apiRequest<UploadLinkState>(uploadRoutes(target).request(), {
    cache: "no-store",
  });
}

export async function uploadRequestedDocument(
  target: UploadTarget,
  itemId: string,
  file: File,
) {
  const routes = uploadRoutes(target);
  const started = await apiRequest<{ documentId: string; uploadUrl: string }>(routes.documents(), {
    method: "POST",
    body: jsonBody({ itemId, fileName: file.name, contentType: file.type, size: file.size }),
  });
  let stored: Response;
  try {
    stored = await apiFetch(started.uploadUrl, {
      method: "PUT",
      body: file,
      headers: { "Content-Type": file.type },
    });
  } catch {
    throw new ApiClientError("The file could not be sent. Check your connection and try again.", 0);
  }
  if (!stored.ok) throw new ApiClientError("The file could not be sent. Try again.", stored.status);
  return apiRequest<{ document: { id: string; status: string } }>(
    routes.completeDocument(started.documentId),
    { method: "POST" },
  );
}
