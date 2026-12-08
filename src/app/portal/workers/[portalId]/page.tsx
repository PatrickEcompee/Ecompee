import { redirect } from "next/navigation";
import { listPortalWorkers } from "@/backend/modules/portal/workers-service";
import { PortalWorkers } from "@/frontend/features/portal/portal-workers";
import { pageRoutes } from "@/shared/routes/pages";

export default async function PortalWorkersPage({
  params,
}: {
  params: Promise<{ portalId: string }>;
}) {
  const { portalId } = await params;
  const result = await listPortalWorkers(portalId);
  if (!result.allowed)
    redirect(result.reason === "unauthenticated" ? pageRoutes.login : pageRoutes.portal);
  return (
    <PortalWorkers
      portalId={portalId}
      organizationName={result.organizationName}
      company={result.company}
      templates={result.templates}
      workers={result.workers}
      industries={result.industries}
      defaultIndustry={result.defaultIndustry}
    />
  );
}
