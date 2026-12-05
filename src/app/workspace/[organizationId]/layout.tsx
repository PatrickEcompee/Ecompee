import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { requireSession } from "@/backend/auth/session";
import { Organization } from "@/backend/modules/organizations/models/organization";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import { WorkspaceShell } from "@/frontend/features/workspace/workspace-shell";
import { WorkspaceStateProvider } from "@/frontend/features/workspace/workspace-state-provider";
import { pageRoutes } from "@/shared/routes/pages";

export default async function TenantWorkspaceLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  const access = await authorizeCurrentTenantAccess(organizationId, "workspace:access");
  if (!access.allowed) {
    if (access.reason === "unauthenticated") redirect(pageRoutes.login);
    if (access.reason === "forbidden") notFound();
    return (
      <main role="alert" className="p-8">
        Workspace temporarily unavailable. Please try again.
      </main>
    );
  }

  const organization = await Organization.findOne({ _id: access.organizationId, status: "active" })
    .select("name")
    .lean()
    .exec();
  if (!organization) notFound();
  const session = await requireSession();
  if (!session.authenticated) redirect(pageRoutes.login);
  const role = access.role === "contractor_admin" ? "contractor" : "reviewer";
  const basePath = pageRoutes.workspaceForOrganization(access.organizationId);

  return (
    <WorkspaceStateProvider key={access.organizationId}>
      <WorkspaceShell
        role={role}
        isWorkspaceOwner={access.isOwner}
        basePath={basePath}
        workspaceName={organization.name}
        userName={session.user.name}
      >
        {children}
      </WorkspaceShell>
    </WorkspaceStateProvider>
  );
}
