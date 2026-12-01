import { notFound, redirect } from "next/navigation";
import { getCurrentSession, requireSession } from "@/backend/auth/session";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import { Organization } from "@/backend/modules/organizations/models/organization";
import { WorkspaceScreen } from "./workspace-screen";
import { WorkspaceShell } from "./workspace-shell";
import { AdminScreen } from "./admin-screen";

export async function PlatformDashboard({ path }: { path: string[] }) {
  let access: Awaited<ReturnType<typeof requireSession>>;
  try {
    access = await requireSession();
  } catch {
    return <main role="alert" className="p-8">Dashboard temporarily unavailable. Please try again.</main>;
  }
  if (!access.authenticated) redirect("/login");
  if (access.user.platformRole !== "platform_super_admin") notFound();

  return (
    <AdminScreen path={path} userName={access.session.user.name} />
  );
}

export async function TenantDashboard({ organizationId, path }: { organizationId: string; path: string[] }) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:read");
  if (!access.allowed) {
    if (access.reason === "unauthenticated") redirect("/login");
    if (access.reason === "forbidden") notFound();
    return <main role="alert" className="p-8">Workspace temporarily unavailable. Please try again.</main>;
  }

  // The preview's company-management pages are not available to reviewer accounts.
  const companyAdminSections = ["subcontractors", "training", "team", "billing", "settings"];
  if (access.role === "contractor_reviewer" && companyAdminSections.includes(path[0] ?? "")) {
    notFound();
  }

  const organization = await Organization.findOne({ _id: access.organizationId, status: "active" }).select("name").lean().exec();
  if (!organization) notFound();
  const session = await getCurrentSession();
  const role = access.role === "contractor_admin" ? "contractor" : "reviewer";
  const basePath = `/workspace/${access.organizationId}`;

  return (
      <WorkspaceShell role={role} path={path} basePath={basePath} workspaceName={organization.name} userName={session?.user?.name}>
        <WorkspaceScreen role={role} path={path} basePath={basePath} organizationId={access.organizationId} userName={session?.user?.name} userEmail={session?.user?.email} workspaceName={organization.name} />
      </WorkspaceShell>
  );
}
