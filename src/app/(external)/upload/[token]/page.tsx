import Link from "next/link";
import { CircleAlert, ShieldCheck } from "lucide-react";

export default async function UploadLinkPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  void token;
  return (
    <main className="upload-preview-page">
      <section className="upload-card">
        <span className="upload-state-icon">
          <CircleAlert size={23} />
        </span>
        <p className="eyebrow">Secure document upload</p>
        <h1>We can’t verify this link yet</h1>
        <p>
          Upload links need a server-side token check before showing request details or accepting a
          file. The upload service is not connected in this frontend preview.
        </p>
        <p className="upload-security-note">
          <ShieldCheck size={15} /> No file was selected, transferred or stored.
        </p>
        <Link href="/" className="subtle-link">
          Return to ECOMPEE
        </Link>
      </section>
    </main>
  );
}
