import {
  listPlatformRequirementLibrary,
  savePlatformRequirementTemplate,
} from "@/backend/modules/compliance/platform-library-service";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

export async function GET() {
  try {
    const result = await listPlatformRequirementLibrary();
    if (!result.allowed)
      return apiError(
        result.reason === "unauthenticated" ? "UNAUTHENTICATED" : "FORBIDDEN",
        "Platform administrator access is required.",
        result.reason === "unauthenticated" ? 401 : 403,
      );
    return apiSuccess({ templates: result.templates });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Requirement library could not be loaded.", 503);
  }
}

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request body.", 400);
  }
  try {
    const result = await savePlatformRequirementTemplate(input);
    if (!result.allowed) {
      if (result.reason === "validation")
        return apiError(
          "VALIDATION_ERROR",
          "Enter a trade and valid requirements. Dated requirements need a renewal period.",
          400,
        );
      if (result.reason === "duplicate")
        return apiError("CONFLICT", "A requirement template already exists for this trade.", 409);
      return apiError(
        result.reason === "unauthenticated" ? "UNAUTHENTICATED" : "FORBIDDEN",
        "Platform administrator access is required.",
        result.reason === "unauthenticated" ? 401 : 403,
      );
    }
    return apiSuccess({ template: result.template }, 201);
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Requirement template could not be saved.", 503);
  }
}
