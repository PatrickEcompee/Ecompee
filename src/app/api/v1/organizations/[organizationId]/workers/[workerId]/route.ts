import { z } from "zod";
import { archiveWorker, updateWorker } from "@/backend/modules/workers/service";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { workerUpdateSchema } from "@/backend/modules/records/validation";

const paramsSchema = z.object({
  organizationId: z.string().regex(/^[a-f\d]{24}$/i),
  workerId: z.string().regex(/^[a-f\d]{24}$/i),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ organizationId: string; workerId: string }> },
) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return apiError("NOT_FOUND", "Worker not found.", 404);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request body.", 400);
  }
  const parsed = workerUpdateSchema.safeParse(body);
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0)
    return apiError("VALIDATION_ERROR", "Enter valid worker details.", 400);
  try {
    const result = await updateWorker(
      parsedParams.data.organizationId,
      parsedParams.data.workerId,
      parsed.data,
    );
    if (!result.allowed) {
      if (result.reason === "invalid_industry")
        return apiError("VALIDATION_ERROR", "Choose an industry configured for this workspace.", 400);
      if (result.reason === "duplicate")
        return apiError(
          "CONFLICT",
          "A worker with this name already exists for this subcontractor.",
          409,
        );
      if (result.reason === "not_found" || result.reason === "subcontractor_not_found")
        return apiError("NOT_FOUND", "Worker or subcontractor not found.", 404);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ worker: result.record });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Worker could not be updated.", 503);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string; workerId: string }> },
) {
  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) return apiError("NOT_FOUND", "Worker not found.", 404);
  try {
    const result = await archiveWorker(parsed.data.organizationId, parsed.data.workerId);
    if (!result.allowed) {
      if (result.reason === "not_found") return apiError("NOT_FOUND", "Worker not found.", 404);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ archived: true });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Worker could not be archived.", 503);
  }
}
