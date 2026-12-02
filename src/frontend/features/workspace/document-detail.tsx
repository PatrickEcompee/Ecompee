import Link from "next/link";
import { WorkspaceUnavailable } from "@/frontend/features/workspace/unavailable";

export function DocumentDetailUnavailable({ basePath }: { basePath: string }) {
  return (
    <>
      <Link href={`${basePath}/documents`} className="text-body-small mb-5 inline-block text-[var(--muted)]">
        ← Back to documents
      </Link>
      <WorkspaceUnavailable title="Document details" />
    </>
  );
}
