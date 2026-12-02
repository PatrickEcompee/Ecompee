import { apiRequest, jsonBody } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/routes/api";

export type RequirementItem = {
  id: string;
  name: string;
  type: string;
  noExpiry: boolean;
  renewalMonths?: number;
};
export type RequirementTemplate = {
  id: string;
  trade: string;
  isStarter: boolean;
  requirements: RequirementItem[];
  usedBy: number;
};

export async function listRequirementTemplates(organizationId: string) {
  return apiRequest<{ templates: RequirementTemplate[] }>(
    apiRoutes.organization(organizationId).requirements(),
  );
}

export async function createRequirementTemplate(organizationId: string, trade: string) {
  return apiRequest<{ template: RequirementTemplate }>(
    apiRoutes.organization(organizationId).requirements(),
    { method: "POST", body: jsonBody({ trade }) },
  );
}

export async function saveRequirementTemplate(
  organizationId: string,
  id: string,
  requirements: Omit<RequirementItem, "id">[],
) {
  return apiRequest<{ template: RequirementTemplate }>(
    apiRoutes.organization(organizationId).requirementTemplate(id),
    { method: "PUT", body: jsonBody({ requirements }) },
  );
}
