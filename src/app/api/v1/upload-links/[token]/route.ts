import { getUploadLinkRequest } from "@/backend/modules/documents/service";
import { uploadLinkTokenSchema } from "@/backend/modules/requests/validation";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

function noStore(response: Response) {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = uploadLinkTokenSchema.safeParse((await params).token);
  if (!token.success) return noStore(apiError("NOT_FOUND", "This upload link is not valid.", 404));
  try {
    const result = await getUploadLinkRequest(token.data);
    if (!result.allowed) {
      if (result.reason === "invalid")
        return noStore(apiError("NOT_FOUND", "This upload link is not valid.", 404));
      return noStore(apiSuccess({ state: result.reason }));
    }
    return noStore(apiSuccess({ state: "open", request: result.request }));
  } catch {
    return noStore(apiError("SERVICE_UNAVAILABLE", "The upload link could not be checked.", 503));
  }
}
