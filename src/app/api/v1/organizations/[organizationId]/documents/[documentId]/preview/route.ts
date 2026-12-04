import { z } from "zod";
import { checkEvidencePreview, openEvidencePreview } from "@/backend/modules/documents/service";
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
    const result = await openEvidencePreview(
      parsedParams.data.organizationId,
      parsedParams.data.documentId,
    );
    if (!result.allowed) {
      if (result.reason === "not_found") return apiError("NOT_FOUND", "Document not found.", 404);
      return tenantAccessErrorResponse(result)!;
    }
    return new Response(result.body, {
      headers: {
        "Content-Type": result.contentType,
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        ...(result.size ? { "Content-Length": String(result.size) } : {}),
      },
    });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The document could not be opened.", 503);
  }
}

export async function HEAD(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string; documentId: string }> },
) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return new Response(null, { status: 404 });
  try {
    const result = await checkEvidencePreview(
      parsedParams.data.organizationId,
      parsedParams.data.documentId,
    );
    if (!result.allowed) {
      if (result.reason === "not_found") return new Response(null, { status: 404 });
      return new Response(null, { status: tenantAccessErrorResponse(result)!.status });
    }
    return new Response(null, {
      headers: {
        "Content-Type": result.contentType,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
