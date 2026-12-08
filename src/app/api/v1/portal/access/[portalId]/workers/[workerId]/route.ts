import { archivePortalWorker, updatePortalWorker } from "@/backend/modules/portal/workers-service";
import { portalWorkerError } from "@/backend/modules/portal/worker-errors";
import { portalWorkerUpdateSchema } from "@/backend/modules/records/validation";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

type Context = { params: Promise<{ portalId: string; workerId: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const parsed = portalWorkerUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return apiError("VALIDATION_ERROR", "Enter the worker's name, industry and role.", 400);
  try {
    const { portalId, workerId } = await params;
    const result = await updatePortalWorker(portalId, workerId, parsed.data);
    if (!result.allowed) return portalWorkerError(result.reason);
    return apiSuccess({});
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The worker could not be updated.", 503);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const { portalId, workerId } = await params;
    const result = await archivePortalWorker(portalId, workerId);
    if (!result.allowed) return portalWorkerError(result.reason);
    return apiSuccess({});
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The worker could not be deactivated.", 503);
  }
}
