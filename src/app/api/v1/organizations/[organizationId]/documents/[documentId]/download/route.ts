import { z } from "zod";
import { createEvidenceDownloadUrl } from "@/backend/modules/documents/service";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError } from "@/backend/utils/api-response";

const paramsSchema = z.object({
  organizationId: z.string().regex(/^[a-f\d]{24}$/i),
  documentId: z.string().regex(/^[a-f\d]{24}$/i),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string; documentId: string }> },
) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return apiError("NOT_FOUND", "Document not found.", 404);
  try {
    const result = await createEvidenceDownloadUrl(
      parsedParams.data.organizationId,
      parsedParams.data.documentId,
    );
    if (!result.allowed) {
      if (result.reason === "not_found") return apiError("NOT_FOUND", "Document not found.", 404);
      return tenantAccessErrorResponse(result)!;
    }
    return new Response(null, {
      status: 302,
      headers: {
        Location: result.url,
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The document could not be opened.", 503);
  }
}
