import { WorkspaceUnavailable } from "@/frontend/features/workspace/unavailable";

export function DocumentsOverview({ review }: { basePath: string; review: boolean; available?: boolean }) {
  return (
    <WorkspaceUnavailable title={review ? "Review queue" : "Documents"} />
  );
}
