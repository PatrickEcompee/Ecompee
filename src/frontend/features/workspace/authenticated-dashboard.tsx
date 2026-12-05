import { notFound, redirect } from "next/navigation";
import { requireSession } from "@/backend/auth/session";
import { Organization } from "@/backend/modules/organizations/models/organization";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import { WorkspaceScreen } from "./workspace-screen";
import { pageRoutes } from "@/shared/routes/pages";
import { AdminScreen } from "@/frontend/features/admin/admin-screen";

function canReviewerOpenPath(path: string[]): boolean {
  if (path.length === 0) return true;
  if (path.length === 1 && path[0] === "documents") return true;
  if (path.length !== 2 || path[0] !== "documents") return false;
  return path[1] === "review" || /^[a-f\d]{24}$/i.test(path[1]);
}

export async function PlatformDashboard({ path }: { path: string[] }) {
  let access: Awaited<ReturnType<typeof requireSession>>;
  try {
    access = await requireSession();
  } catch {
    return (
      <main role="alert" className="p-8">
        Dashboard temporarily unavailable. Please try again.
      </main>
    );
  }
  if (!access.authenticated) redirect(pageRoutes.login);
  if (access.user.platformRole !== "platform_super_admin") notFound();

  return <AdminScreen path={path} userName={access.user.name} userEmail={access.user.email} />;
}

export async function TenantDashboard({
  organizationId,
  path,
}: {
  organizationId: string;
  path: string[];
}) {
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

  if (access.role === "contractor_reviewer" && !canReviewerOpenPath(path)) notFound();
  if (path[0] === "profile" && access.role === "contractor_admin" && !access.isOwner) {
    notFound();
  }
  if (path[0] === "team" && !access.isOwner) notFound();
  if (["billing", "settings"].includes(path[0] ?? "") && !access.isOwner) notFound();
  const organization = await Organization.findOne({
    _id: access.organizationId,
    status: "active",
  })
    .select("name")
    .lean()
    .exec();
  if (!organization) notFound();
  const current = await requireSession();
  if (!current.authenticated) redirect(pageRoutes.login);
  const role = access.role === "contractor_admin" ? "contractor" : "reviewer";

  return (
    <WorkspaceScreen
      role={role}
      path={path}
      basePath={pageRoutes.workspaceForOrganization(access.organizationId)}
      organizationId={access.organizationId}
      userName={current.user.name}
      userEmail={current.user.email}
      workspaceName={organization.name}
    />
  );
}
