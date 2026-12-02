export const importTypes = ["subcontractors", "workers", "requirements", "staff"] as const;
export type ImportType = (typeof importTypes)[number];

export const importTemplateColumns: Record<ImportType, string[]> = {
  subcontractors: [
    "company_name",
    "trade",
    "primary_contact",
    "email",
    "phone",
    "address",
    "notes",
  ],
  workers: ["subcontractor_name", "worker_name", "trade", "role"],
  requirements: [
    "trade",
    "document_name",
    "document_type",
    "evidence_scope",
    "no_expiry",
    "renewal_months",
  ],
  staff: ["full_name", "email", "role"],
};

export const importTemplateMimeTypes = [
  "text/csv",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/octet-stream",
];

export const maxImportBytes = 10 * 1024 * 1024;
export const maxImportRows = 5000;
