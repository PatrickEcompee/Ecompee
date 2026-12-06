import { z } from "zod";
import { listWorkspaceNotifications } from "@/backend/modules/documents/service";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

const paramsSchema = z.object({ organizationId: z.string().regex(/^[a-f\d]{24}$/i) });

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return apiError("NOT_FOUND", "Workspace not found.", 404);
  try {
    const result = await listWorkspaceNotifications(parsedParams.data.organizationId);
    if (!result.allowed) return tenantAccessErrorResponse(result)!;
    return apiSuccess({ canManage: result.canManage, notifications: result.notifications });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Notifications could not be loaded.", 503);
  }
}
