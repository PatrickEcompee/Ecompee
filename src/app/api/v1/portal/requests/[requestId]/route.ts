import { getUploadLinkRequest } from "@/backend/modules/documents/service";
import { resolvePortalUpload } from "@/backend/modules/portal/requests-service";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

function noStore(response: Response) {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ requestId: string }> },
) {
  try {
    const portal = await resolvePortalUpload((await params).requestId);
    if (!portal.allowed)
      return noStore(
        portal.reason === "unauthenticated"
          ? apiError("UNAUTHENTICATED", "Authentication is required.", 401)
          : apiError("NOT_FOUND", "This request was not found.", 404),
      );
    const result = await getUploadLinkRequest(portal.source);
    if (!result.allowed) {
      if (result.reason === "invalid")
        return noStore(apiError("NOT_FOUND", "This request was not found.", 404));
      return noStore(apiSuccess({ state: result.reason }));
    }
    return noStore(apiSuccess({ state: "open", request: result.request }));
  } catch {
    return noStore(apiError("SERVICE_UNAVAILABLE", "The request could not be loaded.", 503));
  }
}
