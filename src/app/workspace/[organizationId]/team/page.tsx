import { notFound, redirect } from "next/navigation";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import { TeamOverview } from "@/frontend/features/workspace/team-overview";
import { pageRoutes } from "@/shared/routes/pages";

export default async function Page({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) {
    if (access.reason === "unauthenticated") redirect(pageRoutes.login);
    notFound();
  }
  if (!access.isOwner) notFound();
  return <TeamOverview organizationId={access.organizationId} />;
}
