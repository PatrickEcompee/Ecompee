import { z } from "zod";
import { getDocumentRequest } from "@/backend/modules/requests/service";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

const paramsSchema = z.object({
  organizationId: z.string().regex(/^[a-f\d]{24}$/i),
  requestId: z.string().regex(/^[a-f\d]{24}$/i),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string; requestId: string }> },
) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return apiError("NOT_FOUND", "Request not found.", 404);
  try {
    const result = await getDocumentRequest(
      parsedParams.data.organizationId,
      parsedParams.data.requestId,
    );
    if (!result.allowed) {
      if (result.reason === "not_found") return apiError("NOT_FOUND", "Request not found.", 404);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ request: result.record });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The request could not be loaded.", 503);
  }
}
