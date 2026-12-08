import { z } from "zod";
import {
  getPortalAccess,
  invitePortalUser,
  setPortalAccessEnabled,
} from "@/backend/modules/portal/service";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

type Context = { params: Promise<{ organizationId: string; subcontractorId: string }> };

const paramsSchema = z.object({
  organizationId: z.string().regex(/^[a-f\d]{24}$/i),
  subcontractorId: z.string().regex(/^[a-f\d]{24}$/i),
});
const enabledSchema = z.object({ enabled: z.boolean() });
const notFound = () => apiError("NOT_FOUND", "Subcontractor not found.", 404);

export async function GET(_request: Request, { params }: Context) {
  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) return notFound();
  try {
    const result = await getPortalAccess(parsed.data.organizationId, parsed.data.subcontractorId);
    if (!result.allowed)
      return result.reason === "not_found" ? notFound() : tenantAccessErrorResponse(result)!;
    return apiSuccess({ portal: result.portal });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Portal access could not be loaded.", 503);
  }
}

export async function POST(_request: Request, { params }: Context) {
  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) return notFound();
  try {
    const result = await invitePortalUser(parsed.data.organizationId, parsed.data.subcontractorId);
    if (!result.allowed) {
      if (result.reason === "not_found") return notFound();
      if (result.reason === "already_has_account")
        return apiError("CONFLICT", "This subcontractor already has a portal account.", 409);
      if (result.reason === "email_in_use")
        return apiError(
          "CONFLICT",
          "This email belongs to a workspace user. Change the subcontractor email first.",
          409,
        );
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ invited: true }, 201);
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The invitation could not be sent.", 503);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) return notFound();
  const body = enabledSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return apiError("VALIDATION_ERROR", "Invalid request.", 400);
  try {
    const result = await setPortalAccessEnabled(
      parsed.data.organizationId,
      parsed.data.subcontractorId,
      body.data.enabled,
    );
    if (!result.allowed) {
      if (result.reason === "not_found")
        return apiError("NOT_FOUND", "There is no portal access to change.", 404);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ enabled: body.data.enabled });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Portal access could not be changed.", 503);
  }
}
