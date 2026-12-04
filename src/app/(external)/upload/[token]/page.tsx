import { UploadRequestPage } from "@/frontend/features/upload/upload-request-page";

export default async function UploadLinkPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <div className="dark bg-background text-foreground min-h-dvh">
      <UploadRequestPage token={token} />
    </div>
  );
}
