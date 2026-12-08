import { apiRequest, jsonBody } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/routes/api";
import type { Industry } from "@/shared/validations/industry";

export type SubcontractorRecord = {
  id: string;
  name: string;
  industry: Industry;
  contact: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  status: "active" | "archived";
  workers: number;
};

export async function listSubcontractors(organizationId: string, status?: "active" | "archived") {
  return apiRequest<{ subcontractors: SubcontractorRecord[] }>(
    apiRoutes.organization(organizationId).subcontractors({ status }),
  );
}

export async function saveSubcontractor(
  organizationId: string,
  input: Record<string, unknown>,
  id?: string,
) {
  const routes = apiRoutes.organization(organizationId);
  const payload = await apiRequest<{ subcontractor: SubcontractorRecord }>(
    id ? routes.subcontractor(id) : routes.subcontractors(),
    { method: id ? "PATCH" : "POST", body: jsonBody(input) },
  );
  return { record: payload.subcontractor };
}

export async function archiveSubcontractor(organizationId: string, id: string) {
  return apiRequest<{ message?: string }>(
    apiRoutes.organization(organizationId).subcontractor(id),
    {
      method: "DELETE",
    },
  );
}

export type PortalAccess = {
  status: "none" | "invited" | "active" | "disabled";
  email: string;
  hasAccount: boolean;
  inviteExpired: boolean;
};

export function getPortalAccess(organizationId: string, id: string) {
  return apiRequest<{ portal: PortalAccess }>(
    apiRoutes.organization(organizationId).subcontractorPortal(id),
  );
}

export function invitePortalUser(organizationId: string, id: string) {
  return apiRequest<{ invited: boolean }>(
    apiRoutes.organization(organizationId).subcontractorPortal(id),
    { method: "POST" },
  );
}

export function setPortalAccessEnabled(organizationId: string, id: string, enabled: boolean) {
  return apiRequest<{ enabled: boolean }>(
    apiRoutes.organization(organizationId).subcontractorPortal(id),
    { method: "PATCH", body: jsonBody({ enabled }) },
  );
}
