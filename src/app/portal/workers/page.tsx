import { redirect } from "next/navigation";
import { listCurrentPortals } from "@/backend/modules/portal/service";
import { pageRoutes } from "@/shared/routes/pages";

export default async function PortalWorkersIndexPage() {
  const result = await listCurrentPortals();
  if (!result.authenticated) redirect(pageRoutes.login);
  const [portal] = result.portals;
  redirect(portal ? pageRoutes.portalWorkers(portal.id) : pageRoutes.workspace);
}
