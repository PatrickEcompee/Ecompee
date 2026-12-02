import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { MockWorkspaceProvider } from "@/frontend/preview/mock-workspace-provider";

export default function PreviewLayout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();
  return <MockWorkspaceProvider>{children}</MockWorkspaceProvider>;
}
