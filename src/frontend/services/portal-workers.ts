import type { IssuedRequestLink, NewDocumentRequest } from "@/frontend/services/requests";
import { apiRequest, jsonBody } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/routes/api";

export const addPortalWorker = (
  portalId: string,
  input: { name: string; industry: string; role: string },
) => apiRequest(apiRoutes.portalWorkers(portalId), { method: "POST", body: jsonBody(input) });

export const updatePortalWorker = (
  portalId: string,
  workerId: string,
  input: { name?: string; industry?: string; role?: string; shared?: boolean },
) =>
  apiRequest(apiRoutes.portalWorker(portalId, workerId), {
    method: "PATCH",
    body: jsonBody(input),
  });

export const deactivatePortalWorker = (portalId: string, workerId: string) =>
  apiRequest(apiRoutes.portalWorker(portalId, workerId), { method: "DELETE" });

export async function createPortalDocumentRequest(portalId: string, input: NewDocumentRequest) {
  return apiRequest<IssuedRequestLink>(apiRoutes.portalDocumentRequests(portalId), {
    method: "POST",
    body: jsonBody(input),
  });
}
