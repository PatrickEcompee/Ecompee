import { z } from "zod";
import { reissueDocumentRequestLink } from "@/backend/modules/requests/service";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

const paramsSchema = z.object({
  organizationId: z.string().regex(/^[a-f\d]{24}$/i),
  requestId: z.string().regex(/^[a-f\d]{24}$/i),
});

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string; requestId: string }> },
) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return apiError("NOT_FOUND", "Request not found.", 404);
  try {
    const result = await reissueDocumentRequestLink(
      parsedParams.data.organizationId,
      parsedParams.data.requestId,
    );
    if (!result.allowed) {
      if (result.reason === "not_found")
        return apiError("NOT_FOUND", "Request not found or already submitted.", 404);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({
      request: result.record,
      uploadUrl: result.uploadUrl,
      emailSent: result.emailSent,
    });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "A new link could not be issued.", 503);
  }
}
