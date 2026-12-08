import { redirect } from "next/navigation";
import { getPortalOverview } from "@/backend/modules/portal/requests-service";
import { PortalHome } from "@/frontend/features/portal/portal-home";
import { pageRoutes } from "@/shared/routes/pages";

export default async function PortalDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string | string[] }>;
}) {
  const { search } = await searchParams;
  const result = await getPortalOverview();
  if (!result.authenticated) redirect(pageRoutes.login);
  return (
    <PortalHome
      view="documents"
      search={typeof search === "string" ? search : ""}
      userName={result.userName}
      portals={result.portals}
    />
  );
}
