import { notFound, redirect } from "next/navigation";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import { ChecklistOverview } from "@/frontend/features/workspace/checklist-overview";
import { pageRoutes } from "@/shared/routes/pages";

export default async function Page({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:read");
  if (!access.allowed) {
    if (access.reason === "unauthenticated") redirect(pageRoutes.login);
    notFound();
  }
  return (
    <ChecklistOverview
      editable={access.role === "contractor_admin"}
      organizationId={access.organizationId}
    />
  );
}
