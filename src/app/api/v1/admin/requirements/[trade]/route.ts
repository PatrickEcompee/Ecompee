import {
  removePlatformRequirementTemplate,
  savePlatformRequirementTemplate,
} from "@/backend/modules/compliance/platform-library-service";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { Types } from "mongoose";

export const runtime = "nodejs";

export async function PUT(request: Request, { params }: { params: Promise<{ trade: string }> }) {
  const { trade: templateId } = await params;
  if (!Types.ObjectId.isValid(templateId))
    return apiError("NOT_FOUND", "Requirement template not found.", 404);
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request body.", 400);
  }
  try {
    const result = await savePlatformRequirementTemplate(input, templateId);
    if (!result.allowed) {
      if (result.reason === "validation")
        return apiError(
          "VALIDATION_ERROR",
          "Enter a trade and valid requirements. Dated requirements need a renewal period.",
          400,
        );
      if (result.reason === "not_found")
        return apiError("NOT_FOUND", "Requirement template not found.", 404);
      if (result.reason === "duplicate")
        return apiError("CONFLICT", "A requirement template already exists for this trade.", 409);
      return apiError(
        result.reason === "unauthenticated" ? "UNAUTHENTICATED" : "FORBIDDEN",
        "Platform administrator access is required.",
        result.reason === "unauthenticated" ? 401 : 403,
      );
    }
    return apiSuccess({ template: result.template });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Requirement template could not be saved.", 503);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ trade: string }> },
) {
  try {
    const { trade: templateId } = await params;
    const result = await removePlatformRequirementTemplate(templateId);
    if (!result.allowed) {
      if (result.reason === "not_found")
        return apiError("NOT_FOUND", "Requirement template not found.", 404);
      return apiError(
        result.reason === "unauthenticated" ? "UNAUTHENTICATED" : "FORBIDDEN",
        "Platform administrator access is required.",
        result.reason === "unauthenticated" ? 401 : 403,
      );
    }
    return apiSuccess({ deleted: true });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Requirement template could not be deleted.", 503);
  }
}
