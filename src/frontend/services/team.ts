import { apiRequest, jsonBody } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/routes/api";

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  role: "contractor_admin" | "contractor_reviewer";
  status: "active" | "suspended" | "invited";
  isOwner: boolean;
  joinedAt: string;
};
export type TeamInvitation = {
  id: string;
  email: string;
  role: "contractor_admin" | "contractor_reviewer";
  createdAt: string;
  expiresAt: string;
};

export async function getTeam(organizationId: string) {
  return apiRequest<{ members: TeamMember[]; invitations: TeamInvitation[] }>(
    apiRoutes.organization(organizationId).invitations(),
    { cache: "no-store" },
  );
}

export async function updateTeamMember(
  organizationId: string,
  memberId: string,
  values: Partial<Pick<TeamMember, "role" | "status">>,
) {
  return apiRequest<{ message: string }>(
    apiRoutes.organization(organizationId).teamMember(memberId),
    { method: "PATCH", body: jsonBody(values) },
  );
}

export async function inviteTeamMember(
  organizationId: string,
  email: string,
  role: TeamMember["role"],
) {
  return apiRequest<{ message: string }>(apiRoutes.organization(organizationId).invitations(), {
    method: "POST",
    body: jsonBody({ email, role }),
  });
}

export async function revokeTeamInvitation(organizationId: string, invitationId: string) {
  return apiRequest<{ message: string }>(
    apiRoutes.organization(organizationId).invitation(invitationId),
    { method: "DELETE" },
  );
}
