import { apiRequest, jsonBody } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/routes/api";
import type { Industry } from "@/shared/validations/industry";

export type WorkerRecord = {
  id: string;
  name: string;
  industry: Industry;
  role: string;
  companyId: string;
  company: string;
  status: "Active" | "Archived";
};

export async function listWorkers(organizationId: string, status?: "active" | "archived") {
  return apiRequest<{ workers: WorkerRecord[] }>(
    apiRoutes.organization(organizationId).workers({ status }),
  );
}

export async function createWorker(organizationId: string, input: Record<string, unknown>) {
  const payload = await apiRequest<{ worker: WorkerRecord }>(
    apiRoutes.organization(organizationId).workers(),
    { method: "POST", body: jsonBody(input) },
  );
  return { record: payload.worker };
}

export async function updateWorker(
  organizationId: string,
  id: string,
  input: Record<string, unknown>,
) {
  const payload = await apiRequest<{ worker: WorkerRecord }>(
    apiRoutes.organization(organizationId).worker(id),
    { method: "PATCH", body: jsonBody(input) },
  );
  return { record: payload.worker };
}

export async function archiveWorker(organizationId: string, id: string) {
  return apiRequest<{ message?: string }>(apiRoutes.organization(organizationId).worker(id), {
    method: "DELETE",
  });
}
