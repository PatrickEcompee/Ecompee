import { createPortalWorker } from "@/backend/modules/portal/workers-service";
import { portalWorkerError } from "@/backend/modules/portal/worker-errors";
import { portalWorkerInputSchema } from "@/backend/modules/records/validation";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ portalId: string }> },
) {
  const parsed = portalWorkerInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return apiError("VALIDATION_ERROR", "Enter the worker's name, industry and role.", 400);
  try {
    const result = await createPortalWorker((await params).portalId, parsed.data);
    if (!result.allowed) return portalWorkerError(result.reason);
    return apiSuccess({}, 201);
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The worker could not be added.", 503);
  }
}
