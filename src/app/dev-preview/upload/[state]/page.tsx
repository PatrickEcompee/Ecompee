import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { UploadPreview } from "@/frontend/features/workspace/upload-preview";

export default async function UploadStatePage({ params }: { params: Promise<{ state: string }> }) {
  if (process.env.NODE_ENV === "production") return null;
  const { state } = await params;
  return (
    <main className="upload-preview-page">
      <Link href="/dev-preview" className="subtle-link">
        <ArrowLeft size={15} /> Preview roles
      </Link>
      <UploadPreview state={state} />
    </main>
  );
}
