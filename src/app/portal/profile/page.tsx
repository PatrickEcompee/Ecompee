import { redirect } from "next/navigation";
import { listCurrentPortals } from "@/backend/modules/portal/service";
import { WorkspaceProfile } from "@/frontend/features/workspace/workspace-profile";
import { pageRoutes } from "@/shared/routes/pages";

export default async function PortalProfilePage() {
  const result = await listCurrentPortals();
  if (!result.authenticated) redirect(pageRoutes.login);
  return (
    <WorkspaceProfile
      role="subcontractor"
      userName={result.userName}
      userEmail={result.userEmail}
      workspaceName={result.portals.map((portal) => portal.organizationName).join(", ")}
    />
  );
}
