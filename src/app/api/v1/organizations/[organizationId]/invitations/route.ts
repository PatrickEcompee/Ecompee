import { z } from "zod";
import { getTeam, inviteStaff } from "@/backend/auth/invitations";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { emailSchema } from "@/shared/validations/auth";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
export const runtime = "nodejs";
const schema = z.object({
  email: emailSchema,
  role: z.enum(["contractor_admin", "contractor_reviewer"]),
});
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  try {
    const result = await getTeam((await params).organizationId);
    if (!result.allowed) return tenantAccessErrorResponse(result);
    return apiSuccess({ members: result.members, invitations: result.invitations });
  } catch {
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Team details are temporarily unavailable. Please try again.",
      503,
    );
  }
}
export async function POST(
  request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request.", 400);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Enter a valid email and role.", 400);
  try {
    const result = await inviteStaff(
      (await params).organizationId,
      parsed.data.email,
      parsed.data.role,
    );
    if (!result.allowed) {
      if ("reason" in result && result.reason === "already_member")
        return apiError(
          "VALIDATION_ERROR",
          "This person is already a member of this workspace.",
          409,
        );
      if ("reason" in result && result.reason === "already_invited")
        return apiError(
          "VALIDATION_ERROR",
          "An active invitation already exists for this email.",
          409,
        );
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ message: "Invitation sent." });
  } catch (error) {
    const details =
      typeof error === "object" && error !== null
        ? {
            ...(error instanceof Error ? { errorName: error.name } : {}),
            ...("code" in error &&
            (typeof error.code === "string" || typeof error.code === "number")
              ? { errorCode: error.code }
              : {}),
            ...("codeName" in error && typeof error.codeName === "string"
              ? { errorCodeName: error.codeName }
              : {}),
            ...("command" in error && typeof error.command === "string"
              ? { command: error.command }
              : {}),
            ...("syscall" in error && typeof error.syscall === "string"
              ? { syscall: error.syscall }
              : {}),
            ...("responseCode" in error && typeof error.responseCode === "number"
              ? { responseCode: error.responseCode }
              : {}),
          }
        : {};
    console.error("[team] Invitation request failed.", details);
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Invitation could not be sent. Please try again later.",
      503,
    );
  }
}
