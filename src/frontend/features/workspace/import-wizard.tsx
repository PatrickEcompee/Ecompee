"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Download, Upload } from "lucide-react";
import { Button } from "@/frontend/components/ui/button";
import {
  confirmImport,
  downloadImportTemplate,
  listImports,
  previewImport,
  type ImportAuditEvent,
  type ImportHistory,
  type ImportPreview,
  type ImportResult,
  type ImportType,
} from "@/frontend/services/imports";

const importLabels: Record<ImportType, string> = {
  subcontractors: "Subcontractors",
  workers: "Workers",
  requirements: "Requirement templates",
  staff: "Staff roster",
};

const importGuidance: Record<ImportType, string[]> = {
  subcontractors: [
    "One subcontractor per row. Company name, industry, primary contact, and a valid email are required.",
    "Duplicate company names are skipped; existing records are never overwritten.",
  ],
  workers: [
    "One worker per row. subcontractor_name must exactly match an active workspace subcontractor.",
    "Choose an active workspace industry from the downloaded template.",
    "Worker names must be unique within their subcontractor; duplicate rows are skipped.",
  ],
  requirements: [
    "Assign each document requirement to an active workspace industry from the downloaded template.",
    "Use evidence_scope: company or worker to keep evidence assigned to the right record.",
    "Expiry dates and no-expiry status are recorded on each evidence document, not in this template.",
  ],
  staff: [
    "Use contractor_admin or contractor_reviewer for role.",
    "Valid staff rows are sent through the normal invitation email flow; passwords are not imported.",
  ],
};

export function ImportWizard({
  organizationId,
  initialType,
  onComplete,
}: {
  organizationId: string;
  initialType: ImportType;
  onComplete: () => void;
}) {
  const [type, setType] = useState<ImportType>(initialType);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [history, setHistory] = useState<ImportHistory[]>([]);
  const [audit, setAudit] = useState<ImportAuditEvent[]>([]);

  useEffect(() => {
    listImports(organizationId)
      .then((payload) => {
        setHistory(payload.imports);
        setAudit(payload.audit);
      })
      .catch(() => undefined);
  }, [organizationId, result]);

  async function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      toast.error("Choose a CSV or XLSX file to continue.");
      return;
    }
    setBusy(true);
    setPreview(null);
    setResult(null);
    try {
      const payload = await previewImport(organizationId, type, file);
      setPreview(payload.preview);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Import preview could not be prepared. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!preview || preview.status !== "ready") return;
    setBusy(true);
    try {
      const payload = await confirmImport(organizationId, preview.id);
      setResult(payload.result);
      toast.success(
        `Import completed: ${payload.result.imported} imported, ${payload.result.skipped} duplicates skipped.`,
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Import could not be confirmed. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function download(format: "csv" | "xlsx") {
    try {
      const url = URL.createObjectURL(await downloadImportTemplate(organizationId, type, format));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `ecompee-${type}-template.${format}`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Template could not be downloaded. Try again.",
      );
    }
  }

  const previewLabel = (row: Record<string, unknown>) => {
    if (type === "subcontractors")
      return `${row.company_name ?? row.name ?? "Company"} · ${row.industry ?? ""}`;
    if (type === "workers")
      return `${row.worker_name ?? row.name ?? "Worker"} · ${row.subcontractor_name ?? ""}`;
    if (type === "requirements")
      return `${row.industry ?? ""} · ${row.document_name ?? row.name ?? "Requirement"}`;
    return `${row.full_name ?? row.name ?? "Staff member"} · ${row.email ?? ""}`;
  };

  const field = (label: string, control: ReactNode) => (
    <label className="text-label block space-y-2">
      {label}
      {control}
    </label>
  );

  return (
    <div className="dialog-form">
      {result ? (
        <div className="rounded-xl border border-green-900 bg-green-950/25 p-4" role="status">
          <h3 className="font-semibold text-[var(--accent)]">Import completed</h3>
          <p className="text-body-small mt-2">
            {result.imported} imported · {result.skipped} duplicates skipped
            {result.failed?.length ? ` · ${result.failed.length} invitation(s) failed` : ""}.
          </p>
          {result.failed?.map((item) => (
            <p key={item.row} className="text-metadata mt-2 text-amber-400">
              Row {item.row}: {item.reason}
            </p>
          ))}
          <div className="mt-4">
            <Button type="button" variant="secondary" onClick={onComplete}>
              Close and refresh
            </Button>
          </div>
        </div>
      ) : (
        <>
          {field(
            "Import template",
            <select
              value={type}
              onChange={(event) => {
                setType(event.target.value as ImportType);
                setPreview(null);
                setFile(null);
              }}
              disabled={busy}
              className="text-body-small mt-2 h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3"
            >
              {Object.entries(importLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>,
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => void download("xlsx")}>
              <Download size={14} /> Download XLSX template
            </Button>
            <Button type="button" variant="secondary" onClick={() => void download("csv")}>
              <Download size={14} /> Download CSV template
            </Button>
          </div>
          <ul className="text-metadata list-disc space-y-1 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-5 py-3 text-[var(--muted)]">
            {importGuidance[type].map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <form onSubmit={prepare} className="space-y-4">
            {field(
              "Completed template file",
              <input
                type="file"
                accept=".csv,.xlsx"
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null);
                  setPreview(null);
                }}
                disabled={busy}
                className="text-body-small mt-2 block w-full file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--surface-raised)] file:px-3 file:py-2"
              />,
            )}
            <p className="text-metadata text-[var(--muted)]">
              Up to 10 MiB and 5,000 rows. ECOMPEE CSV/XLSX templates only. Duplicates are skipped;
              validation errors block the import.
            </p>
            <div className="dialog-actions">
              <Button type="submit" disabled={!file || busy}>
                <Upload size={14} /> {busy ? "Preparing preview?" : "Preview import"}
              </Button>
            </div>
          </form>
          {preview && (
            <section
              className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4"
              aria-live="polite"
            >
              <div>
                <h3 className="font-semibold">Preview · {preview.filename}</h3>
                <p className="text-body-small mt-1 text-[var(--muted)]">
                  {preview.rowCount} rows · {preview.validRows} ready ·{" "}
                  {preview.duplicateRows.length} duplicates skipped · {preview.errorRows.length}{" "}
                  errors
                </p>
              </div>
              {preview.previewRows.length > 0 && (
                <ul className="text-metadata max-h-36 space-y-1 overflow-y-auto text-[var(--muted)]">
                  {preview.previewRows.map((row, index) => (
                    <li key={`${String(row.rowNumber ?? index)}-${index}`}>
                      Row {String(row.rowNumber ?? index + 2)} · {previewLabel(row)}
                    </li>
                  ))}
                </ul>
              )}
              {preview.duplicateRows.map((item) => (
                <p key={item.row} className="text-metadata text-amber-400">
                  Row {item.row}: {item.reason}
                </p>
              ))}
              {preview.errorRows.map((item) => (
                <p key={item.row} className="text-metadata text-red-400">
                  Row {item.row}: {item.message}
                </p>
              ))}
              <div className="dialog-actions">
                <Button
                  type="button"
                  onClick={() => void confirm()}
                  disabled={preview.status !== "ready" || busy || preview.validRows === 0}
                >
                  {busy ? "Importing…" : `Confirm ${preview.validRows} rows`}
                </Button>
              </div>
            </section>
          )}
        </>
      )}
      {history.length > 0 && (
        <section className="border-t border-[var(--border)] pt-4">
          <h3 className="text-card-title font-semibold">Recent imports</h3>
          <div className="mt-2 space-y-2">
            {history.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="text-metadata flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-3"
              >
                <span>
                  {importLabels[item.type]} · {item.filename}
                  <small className="mt-1 block text-[var(--muted)]">
                    {item.rowCount} rows
                    {item.result
                      ? ` · ${item.result.imported ?? 0} imported · ${item.result.skipped ?? 0} skipped`
                      : ""}
                  </small>
                </span>
                <span
                  className={
                    item.status === "completed"
                      ? "text-[var(--accent)]"
                      : item.status === "blocked"
                        ? "text-red-400"
                        : "text-amber-400"
                  }
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
      {audit.length > 0 && (
        <section className="border-t border-[var(--border)] pt-4">
          <h3 className="text-card-title font-semibold">Import audit history</h3>
          <div className="mt-2 space-y-2">
            {audit.slice(0, 8).map((event) => (
              <div
                key={event.id}
                className="text-metadata rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-3"
              >
                <span className="font-medium">
                  {importLabels[event.type]} {event.action}
                </span>
                <small className="mt-1 block text-[var(--muted)]">
                  {event.actor} · {new Date(event.createdAt).toLocaleString()} ·{" "}
                  {Number(event.summary.valid ?? event.summary.imported ?? 0)} valid,{" "}
                  {Number(
                    event.summary.errors ??
                      (Array.isArray(event.summary.failed) ? event.summary.failed.length : 0),
                  )}{" "}
                  errors, {Number(event.summary.duplicates ?? event.summary.skipped ?? 0)}{" "}
                  duplicates
                </small>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
