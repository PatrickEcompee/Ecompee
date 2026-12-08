import { redirect } from "next/navigation";
import { listCurrentPortals } from "@/backend/modules/portal/service";
import { UploadRequestPage } from "@/frontend/features/upload/upload-request-page";
import { pageRoutes } from "@/shared/routes/pages";

export default async function PortalRequestPage({
  params,
}: {
  params: Promise<{ requestId: string }>;
}) {
  const result = await listCurrentPortals();
  if (!result.authenticated) redirect(pageRoutes.login);
  if (result.portals.length === 0) redirect(pageRoutes.workspace);
  const { requestId } = await params;
  return <UploadRequestPage portalRequestId={requestId} />;
}
