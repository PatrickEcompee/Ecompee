import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentWorkspaceAccess } from "@/backend/auth/workspaces";
import { listCurrentPortals } from "@/backend/modules/portal/service";
import { pageRoutes } from "@/shared/routes/pages";

export default async function WorkspaceEntryPage({
  searchParams,
}: {
  searchParams: Promise<{ choose?: string }>;
}) {
  const access = await getCurrentWorkspaceAccess();
  if (!access.authenticated) {
    if (access.reason === "unauthenticated") redirect("/login");
    return (
      <main className="auth-page">
        <section className="auth-panel" role="alert">
          <h1>Workspace temporarily unavailable</h1>
          <p>Please try again shortly.</p>
        </section>
      </main>
    );
  }

  if (access.user.platformRole === "platform_super_admin") redirect(pageRoutes.admin);
  const { choose } = await searchParams;
  const firstWorkspace = access.workspaces.find(() => true);
  const portalResult = await listCurrentPortals();
  const hasPortal = portalResult.authenticated && portalResult.portals.length > 0;
  if (hasPortal && access.workspaces.length === 0) redirect(pageRoutes.portal);
  if (access.workspaces.length === 1 && firstWorkspace && !hasPortal && choose !== "1") {
    redirect(pageRoutes.workspaceForOrganization(firstWorkspace.id));
  }

  return (
    <main className="auth-page">
      <section className="auth-panel" aria-labelledby="workspace-title">
        <Link href="/" className="auth-logo">
          <Image
            src="/branding/ecompee-logo.png"
            alt="ECOMPEE"
            width={1700}
            height={400}
            priority
          />
        </Link>
        {access.workspaces.length === 0 ? (
          <div className="auth-success">
            <h1 id="workspace-title">No active workspace</h1>
            <p>Your account does not currently have an active organization membership.</p>
            <p className="auth-access-note">Contact your ECOMPEE administrator for access.</p>
          </div>
        ) : (
          <div className="auth-success">
            <h1 id="workspace-title">Choose your workspace</h1>
            <p>Select an organization where your account has active membership.</p>
            <ul className="workspace-access-list">
              {access.workspaces.map((workspace) => (
                <li key={workspace.id}>
                  <Link href={pageRoutes.workspaceForOrganization(workspace.id)}>
                    <span>{workspace.name}</span>
                    <span className="workspace-access-role flex items-center gap-2">
                      {workspace.isOwner ? (
                        <span className="rounded-full border border-[var(--accent)]/40 bg-green-950/50 px-2 py-1 text-xs font-semibold text-[var(--accent)]">
                          Owner
                        </span>
                      ) : null}
                      <span>
                        {workspace.role === "contractor_admin" ? "Company Admin" : "Reviewer"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
              {hasPortal && (
                <li>
                  <Link href={pageRoutes.portal}>
                    <span>Subcontractor portal</span>
                  </Link>
                </li>
              )}
            </ul>
          </div>
        )}
        <div className="auth-footer">
          <span>ECOMPEE · Let’s Make It Easy</span>
          <Link href="/api/auth/signout">Sign out</Link>
        </div>
      </section>
    </main>
  );
}
