import { z } from "zod";
import { createWorker, listWorkers } from "@/backend/modules/workers/service";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { workerInputSchema } from "@/backend/modules/records/validation";

const querySchema = z.object({
  search: z.string().trim().max(100).optional().default(""),
  status: z.enum(["active", "archived"]).optional().default("active"),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const { organizationId } = await params;
  const url = new URL(request.url);
  const query = querySchema.safeParse({
    search: url.searchParams.get("search") ?? "",
    status: url.searchParams.get("status") ?? "active",
  });
  if (!query.success) return apiError("VALIDATION_ERROR", "Choose valid search filters.", 400);
  try {
    const result = await listWorkers(organizationId, query.data.search, query.data.status);
    if (!result.allowed) return tenantAccessErrorResponse(result)!;
    return apiSuccess({ workers: result.records });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Workers could not be loaded.", 503);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const { organizationId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request body.", 400);
  }
  const parsed = workerInputSchema.safeParse(body);
  if (!parsed.success)
    return apiError(
      "VALIDATION_ERROR",
      "Enter valid worker details and select a subcontractor.",
      400,
    );
  try {
    const result = await createWorker(organizationId, parsed.data);
    if (!result.allowed) {
      if (result.reason === "invalid_industry")
        return apiError("VALIDATION_ERROR", "Choose an industry configured for this workspace.", 400);
      if (result.reason === "duplicate")
        return apiError(
          "CONFLICT",
          "A worker with this name already exists for this subcontractor.",
          409,
        );
      if (result.reason === "subcontractor_not_found")
        return apiError("NOT_FOUND", "Subcontractor not found.", 404);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ worker: result.record }, 201);
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Worker could not be created.", 503);
  }
}
