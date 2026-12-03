import { apiRequest, jsonBody } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/routes/api";
import type { Industry } from "@/shared/validations/industry";

export type RequirementItem = {
  id: string;
  name: string;
  scope: "company" | "worker";
};
export type RequirementTemplate = {
  id: string;
  industry: Industry;
  requirements: RequirementItem[];
  usedBy: number;
};

export type EvidenceMetadata = {
  id: string;
  ownerType: "company" | "worker";
  subcontractorId: string;
  workerId: string | null;
  requirementId: string;
  requirementName: string;
  industry: Industry;
  issuer: string;
  certificateNumber: string;
  issueDate: string;
  noExpiry: boolean;
  expiryDate: string;
};

export async function listRequirementTemplates(organizationId: string) {
  return apiRequest<{ templates: RequirementTemplate[] }>(
    apiRoutes.organization(organizationId).requirements(),
  );
}

export async function createRequirementTemplate(organizationId: string, industry: Industry) {
  return apiRequest<{ template: RequirementTemplate }>(
    apiRoutes.organization(organizationId).requirements(),
    { method: "POST", body: jsonBody({ industry }) },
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

export async function listEvidenceMetadata(
  organizationId: string,
  ownerType: "company" | "worker",
  ownerId: string,
) {
  return apiRequest<{ records: EvidenceMetadata[] }>(
    apiRoutes.organization(organizationId).evidence(ownerType, ownerId),
  );
}

export async function createEvidenceMetadata(
  organizationId: string,
  input: {
    ownerType: "company" | "worker";
    subcontractorId: string;
    workerId?: string;
    requirementId: string;
    issuer: string;
    certificateNumber: string;
    issueDate: string;
    noExpiry: boolean;
    expiryDate: string;
  },
) {
  return apiRequest<{ record: EvidenceMetadata }>(
    apiRoutes.organization(organizationId).evidence(),
    {
      method: "POST",
      body: jsonBody(input),
    },
  );
}
