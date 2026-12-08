import { redirect } from "next/navigation";
import { getPortalOverview } from "@/backend/modules/portal/requests-service";
import { PortalHome } from "@/frontend/features/portal/portal-home";
import { pageRoutes } from "@/shared/routes/pages";

export default async function PortalPage() {
  const result = await getPortalOverview();
  if (!result.authenticated) redirect(pageRoutes.login);
  if (result.portals.length === 0) redirect(pageRoutes.workspace);
  return <PortalHome userName={result.userName} portals={result.portals} />;
}
