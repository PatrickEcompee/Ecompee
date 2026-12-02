import { z } from "zod";
import { updateTeamMember } from "@/backend/auth/invitations";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { selfServiceUnavailable } from "@/backend/auth/self-service-availability";

export const runtime = "nodejs";
const schema = z
  .object({
    role: z.enum(["contractor_admin", "contractor_reviewer"]).optional(),
    status: z.enum(["active", "suspended"]).optional(),
  })
  .refine((value) => value.role !== undefined || value.status !== undefined);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ organizationId: string; memberId: string }> },
) {
  const unavailable = selfServiceUnavailable();
  if (unavailable) return unavailable;
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request.", 400);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return apiError("VALIDATION_ERROR", "Choose a valid role or account status.", 400);
  try {
    const { organizationId, memberId } = await params;
    const result = await updateTeamMember(organizationId, memberId, parsed.data);
    if (!result.allowed) {
      if ("reason" in result && result.reason === "last_admin")
        return apiError(
          "VALIDATION_ERROR",
          "A workspace must have at least one active Company Admin.",
          409,
        );
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ message: "Team member updated." });
  } catch {
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Team member could not be updated. Please try again.",
      503,
    );
  }
}
