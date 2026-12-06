import { z } from "zod";
import {
  getWorkspaceDashboard,
  listEvidenceLibrary,
  listExpiryCalendar,
  listReviewQueue,
} from "@/backend/modules/documents/service";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

const paramsSchema = z.object({ organizationId: z.string().regex(/^[a-f\d]{24}$/i) });

export async function GET(
  request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return apiError("NOT_FOUND", "Workspace not found.", 404);
  const view = new URL(request.url).searchParams.get("view");
  try {
    if (view === "dashboard") {
      const result = await getWorkspaceDashboard(parsedParams.data.organizationId);
      if (!result.allowed) return tenantAccessErrorResponse(result)!;
      return apiSuccess({
        today: result.today,
        stats: result.stats,
        flow: result.flow,
        statusCounts: result.statusCounts,
        trades: result.trades,
        days: result.days,
        activity: result.activity,
        attention: result.attention,
      });
    }
    if (view === "expiry") {
      const result = await listExpiryCalendar(parsedParams.data.organizationId);
      if (!result.allowed) return tenantAccessErrorResponse(result)!;
      return apiSuccess({
        today: result.today,
        stats: result.stats,
        items: result.items,
        history: result.history,
      });
    }
    if (view === "review") {
      const result = await listReviewQueue(parsedParams.data.organizationId);
      if (!result.allowed) return tenantAccessErrorResponse(result)!;
      return apiSuccess({ documents: result.records, stats: result.stats });
    }
    const result = await listEvidenceLibrary(parsedParams.data.organizationId);
    if (!result.allowed) return tenantAccessErrorResponse(result)!;
    return apiSuccess({ documents: result.records });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Documents could not be loaded.", 503);
  }
}
