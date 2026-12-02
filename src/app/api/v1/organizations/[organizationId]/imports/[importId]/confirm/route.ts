import { z } from "zod";
import { confirmImport } from "@/backend/modules/imports/service";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

const paramsSchema = z.object({
  organizationId: z.string().regex(/^[a-f\d]{24}$/i),
  importId: z.string().regex(/^[a-f\d]{24}$/i),
});

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string; importId: string }> },
) {
  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) return apiError("NOT_FOUND", "Import preview not found.", 404);
  try {
    const result = await confirmImport(parsed.data.organizationId, parsed.data.importId);
    if (!result.allowed) {
      if (result.reason === "not_found")
        return apiError("NOT_FOUND", "Import preview not found.", 404);
      if (result.reason === "not_ready")
        return apiError(
          "CONFLICT",
          "Import preview is invalid or has expired. Create a new preview.",
          409,
        );
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ result: result.result, alreadyCompleted: result.alreadyCompleted });
  } catch {
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Import could not be committed. No record changes were made.",
      503,
    );
  }
}
