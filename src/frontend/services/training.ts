import { apiRequest, jsonBody } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/routes/api";
import type { TrainingEnquiryInput } from "@/shared/validations/training";

export type SentTrainingEnquiry = {
  enquiry: { id: string; course: string; company: string; traineeCount: number };
};

export async function sendTrainingEnquiry(organizationId: string, input: TrainingEnquiryInput) {
  return apiRequest<SentTrainingEnquiry>(
    apiRoutes.organization(organizationId).trainingEnquiries(),
    { method: "POST", body: jsonBody(input) },
  );
}
