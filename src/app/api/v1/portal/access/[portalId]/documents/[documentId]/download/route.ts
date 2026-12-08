import { createPortalDownloadUrl } from "@/backend/modules/portal/documents-service";
import { apiError } from "@/backend/utils/api-response";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ portalId: string; documentId: string }> },
) {
  try {
    const { portalId, documentId } = await params;
    const url = await createPortalDownloadUrl(portalId, documentId);
    if (!url) return apiError("NOT_FOUND", "Document not found.", 404);
    return new Response(null, {
      status: 302,
      headers: { Location: url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The document could not be opened.", 503);
  }
}
