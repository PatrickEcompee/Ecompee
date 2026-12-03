import { revokeTeamInvitation } from "@/backend/auth/invitations";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string; invitationId: string }> },
) {
  try {
    const { organizationId, invitationId } = await params;
    const result = await revokeTeamInvitation(organizationId, invitationId);
    if (!result.allowed) return tenantAccessErrorResponse(result)!;
    return apiSuccess({ message: "Invitation revoked." });
  } catch {
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Invitation could not be revoked. Please try again.",
      503,
    );
  }
}
