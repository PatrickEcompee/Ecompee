import { DocumentDetail } from "@/frontend/features/workspace/document-detail";
import { WorkspaceStateProvider } from "@/frontend/features/workspace/workspace-state-provider";
import { pageRoutes } from "@/shared/routes/pages";

export default async function PortalDocumentReviewPage({
  params,
}: {
  params: Promise<{ portalId: string; documentId: string }>;
}) {
  const { portalId, documentId } = await params;
  return (
    <WorkspaceStateProvider>
      <DocumentDetail
        organizationId=""
        portalId={portalId}
        basePath={pageRoutes.portal}
        documentId={documentId}
        canReview
      />
    </WorkspaceStateProvider>
  );
}
