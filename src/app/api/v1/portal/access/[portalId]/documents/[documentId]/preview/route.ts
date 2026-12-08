import {
  checkPortalPreview,
  openPortalPreview,
} from "@/backend/modules/portal/documents-service";
import { apiError } from "@/backend/utils/api-response";

export const runtime = "nodejs";

type Context = { params: Promise<{ portalId: string; documentId: string }> };

export async function GET(_request: Request, { params }: Context) {
  try {
    const { portalId, documentId } = await params;
    const file = await openPortalPreview(portalId, documentId);
    if (!file) return apiError("NOT_FOUND", "Document not found.", 404);
    return new Response(file.body, {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        ...(file.size ? { "Content-Length": String(file.size) } : {}),
      },
    });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The document could not be opened.", 503);
  }
}

export async function HEAD(_request: Request, { params }: Context) {
  try {
    const { portalId, documentId } = await params;
    const file = await checkPortalPreview(portalId, documentId);
    if (!file) return new Response(null, { status: 404 });
    return new Response(null, {
      headers: {
        "Content-Type": file.contentType,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
