import { apiRequest, jsonBody } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/api/routes";

export type SubcontractorRecord = {
  id: string;
  name: string;
  trade: string;
  contact: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  status: "active" | "archived";
  workers: number;
};
export type WorkerRecord = {
  id: string;
  name: string;
  trade: string;
  role: string;
  companyId: string;
  company: string;
  status: "Active" | "Archived";
};

export async function listSubcontractors(organizationId: string, status?: "active" | "archived") {
  return apiRequest<{ subcontractors: SubcontractorRecord[] }>(
    apiRoutes.organization(organizationId).subcontractors({ status }),
  );
}

export async function listWorkers(organizationId: string, status?: "active" | "archived") {
  return apiRequest<{ workers: WorkerRecord[] }>(
    apiRoutes.organization(organizationId).workers({ status }),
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
    {
      method: id ? "PATCH" : "POST",
      body: jsonBody(input),
    },
  );
  return { record: payload.subcontractor };
}

export async function createWorker(organizationId: string, input: Record<string, unknown>) {
  const payload = await apiRequest<{ worker: WorkerRecord }>(
    apiRoutes.organization(organizationId).workers(),
    { method: "POST", body: jsonBody(input) },
  );
  return { record: payload.worker };
}

export async function archiveRecord(
  organizationId: string,
  resource: "subcontractors" | "workers",
  id: string,
) {
  const routes = apiRoutes.organization(organizationId);
  return apiRequest<{ message?: string }>(
    resource === "subcontractors" ? routes.subcontractor(id) : routes.worker(id),
    { method: "DELETE" },
  );
}
