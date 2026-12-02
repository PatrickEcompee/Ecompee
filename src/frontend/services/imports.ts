import { apiDownload, apiRequest } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/routes/api";

export type ImportType = "subcontractors" | "workers" | "requirements" | "staff";
export type ImportPreview = {
  id: string;
  filename: string;
  status: "ready" | "blocked";
  rowCount: number;
  validRows: number;
  errorRows: { row: number; message: string }[];
  duplicateRows: { row: number; reason: string }[];
  previewRows: Record<string, unknown>[];
};
export type ImportHistory = {
  id: string;
  type: ImportType;
  filename: string;
  status: string;
  rowCount: number;
  result?: { imported?: number; skipped?: number };
  createdAt: string;
};
export type ImportAuditEvent = {
  id: string;
  importId: string;
  actor: string;
  type: ImportType;
  action: "previewed" | "confirmed";
  summary: Record<string, unknown>;
  createdAt: string;
};
export type ImportResult = {
  imported: number;
  skipped: number;
  failed?: { row: number; reason: string }[];
};

export async function listImports(organizationId: string) {
  return apiRequest<{ imports: ImportHistory[]; audit: ImportAuditEvent[] }>(
    apiRoutes.organization(organizationId).imports(),
    { cache: "no-store" },
  );
}

export async function previewImport(organizationId: string, type: ImportType, file: File) {
  const form = new FormData();
  form.set("type", type);
  form.set("file", file);
  return apiRequest<{ preview: ImportPreview }>(apiRoutes.organization(organizationId).imports(), {
    method: "POST",
    body: form,
  });
}

export async function confirmImport(organizationId: string, importId: string) {
  return apiRequest<{ result: ImportResult }>(
    apiRoutes.organization(organizationId).confirmImport(importId),
    { method: "POST" },
  );
}

export async function downloadImportTemplate(
  organizationId: string,
  type: ImportType,
  format: "csv" | "xlsx",
) {
  return apiDownload(apiRoutes.organization(organizationId).importTemplate(type, format));
}
