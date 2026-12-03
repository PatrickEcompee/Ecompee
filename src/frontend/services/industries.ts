import { apiRequest, jsonBody } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/routes/api";
import type { IndustryOption } from "@/shared/validations/industry";

export async function listIndustries(organizationId: string) {
  return apiRequest<{ industries: IndustryOption[] }>(apiRoutes.organization(organizationId).industries());
}

export async function createIndustry(organizationId: string, name: string) {
  return apiRequest<{ industry: IndustryOption }>(apiRoutes.organization(organizationId).industries(), {
    method: "POST",
    body: jsonBody({ name }),
  });
}

export async function updateIndustry(
  organizationId: string,
  id: string,
  update: { name: string } | { archived: boolean },
) {
  return apiRequest<{ industry: IndustryOption }>(apiRoutes.organization(organizationId).industry(id), {
    method: "PATCH",
    body: jsonBody(update),
  });
}

