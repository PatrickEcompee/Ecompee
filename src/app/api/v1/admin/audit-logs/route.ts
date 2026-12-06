import { listAuditLog } from "@/backend/modules/audit/service";
import { platformAccessErrorResponse } from "@/backend/security/platform-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { auditLogQuerySchema } from "@/shared/validations/platform-settings";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const range = new URL(request.url).searchParams.get("range") ?? undefined;
  const parsed = auditLogQuerySchema.safeParse({ range });
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Choose a listed time range.", 400);
  try {
    const result = await listAuditLog(parsed.data.range);
    if (!result.allowed) return platformAccessErrorResponse(result);
    return apiSuccess({ total: result.total, rows: result.rows });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The audit log could not be loaded.", 503);
  }
}
