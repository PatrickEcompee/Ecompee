"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Archive, Plus, Search } from "lucide-react";
import { Button } from "@/frontend/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/frontend/components/ui/dialog";
import { Input } from "@/frontend/components/ui/input";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import {
  archiveSubcontractor,
  listSubcontractors,
  saveSubcontractor,
  type SubcontractorRecord,
} from "@/frontend/services/subcontractors";
import { industryOptions, type Industry } from "@/shared/validations/industry";

type Props = { organizationId: string; basePath: string };
type FormValues = Pick<
  SubcontractorRecord,
  "name" | "industry" | "contact" | "email" | "phone" | "address" | "notes"
>;
const emptyForm: FormValues = {
  name: "",
  industry: "construction",
  contact: "",
  email: "",
  phone: "",
  address: "",
  notes: "",
};

export function SubcontractorsPage({ organizationId, basePath }: Props) {
  const [records, setRecords] = useState<SubcontractorRecord[]>([]);
  const [status, setStatus] = useState<"active" | "archived">("active");
  const [query, setQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SubcontractorRecord | null>(null);
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const result = await listSubcontractors(organizationId, status);
      setRecords(result.subcontractors);
      setLoadFailed(false);
    } catch (cause) {
      setLoadFailed(true);
      toast.error(cause instanceof Error ? cause.message : "Subcontractors could not be loaded.");
    }
  }, [organizationId, status]);

  useEffect(() => {
    let active = true;
    listSubcontractors(organizationId, status)
      .then((result) => {
        if (active) {
          setRecords(result.subcontractors);
          setLoadFailed(false);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setLoadFailed(true);
          toast.error(cause instanceof Error ? cause.message : "Subcontractors could not be loaded.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [organizationId, status]);

  const visibleRecords = records.filter((record) =>
    `${record.name} ${record.industry} ${record.contact} ${record.email}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  function openForm(record?: SubcontractorRecord) {
    setEditing(record ?? null);
    setForm(
      record
        ? {
            name: record.name,
            industry: record.industry,
            contact: record.contact,
            email: record.email,
            phone: record.phone,
            address: record.address,
            notes: record.notes,
          }
        : emptyForm,
    );
    setDialogOpen(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await saveSubcontractor(organizationId, form, editing?.id);
      setDialogOpen(false);
      toast.success(editing ? "Subcontractor updated." : "Subcontractor added.");
      await refresh();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Subcontractor could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function archive(record: SubcontractorRecord) {
    try {
      await archiveSubcontractor(organizationId, record.id);
      toast.success("Subcontractor archived.");
      await refresh();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Subcontractor could not be archived.");
    }
  }

  return (
    <>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">COMPANY RECORDS</p>
          <h1>Subcontractors</h1>
          <p>Manage subcontractor companies and their worker records.</p>
        </div>
        <Button onClick={() => openForm()}>
          <Plus size={16} /> Add subcontractor
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
        <label className="relative min-w-[180px] flex-1">
          <Search size={14} className="absolute top-3 left-3 text-[var(--muted)]" />
          <Input
            aria-label="Search subcontractors"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search company or contact"
            className="pl-9"
          />
        </label>
        <div className="flex rounded-xl bg-[var(--surface-raised)] p-1">
          {(["active", "archived"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatus(value)}
              className={`text-filter rounded-full px-3 py-2 ${status === value ? "bg-[var(--accent)] text-[#061626]" : "text-[var(--muted)]"}`}
            >
              {value === "active" ? "Active" : "Archived"}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <table className="w-full min-w-[680px] text-left">
          <thead>
            <tr className="border-b border-[var(--border)]">
              {["Company", "Contact", "Workers", "Status", "Actions"].map((heading) => (
                <th
                  key={heading}
                  className="text-caption px-4 py-3 font-semibold tracking-[.1em] text-[var(--muted)] uppercase"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRecords.map((record) => (
              <tr key={record.id} className="border-b border-[var(--border)]/50">
                <td className="text-body-small px-4 py-4">
                  <Link
                    href={`${basePath}/subcontractors/${encodeURIComponent(record.id)}`}
                    className="hover:text-[var(--accent)]"
                  >
                    {record.name}
                  </Link>
                  <small className="text-metadata mt-1 block text-[var(--muted)]">
                    {industryOptions.find((item) => item.value === record.industry)?.label}
                  </small>
                </td>
                <td className="text-metadata px-4 text-[var(--muted)]">
                  {record.contact}
                  <small className="mt-1 block">{record.email}</small>
                </td>
                <td className="text-body-small px-4">{record.workers}</td>
                <td className="text-body-small px-4">{record.status}</td>
                <td className="px-4">
                  <span className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => openForm(record)}
                      className="text-body-small text-[var(--accent)]"
                    >
                      Edit
                    </button>
                    {status === "active" && (
                      <button
                        type="button"
                        onClick={() => void archive(record)}
                        aria-label={`Archive ${record.name}`}
                      >
                        <Archive size={14} />
                      </button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && visibleRecords.length === 0 && (
          <EmptyState
            title={
              loadFailed
                ? "No records to show"
                : query
                  ? "No matching subcontractors"
                  : "No subcontractors yet"
            }
            className="m-4"
          />
        )}
        {loading && (
          <p className="text-body-small p-5 text-[var(--muted)]">Loading subcontractors…</p>
        )}
      </div>
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogTitle>{editing ? "Edit subcontractor" : "Add subcontractor"}</DialogTitle>
          <DialogDescription>
            Company details are stored in this organization’s workspace.
          </DialogDescription>
          <form onSubmit={submit} className="grid gap-3">
            {(["name", "contact", "email", "phone", "address"] as const).map((field) => (
              <label key={field} className="text-body-small grid gap-1 capitalize">
                {field}
                <Input
                  required={field === "name"}
                  type={field === "email" ? "email" : "text"}
                  value={form[field]}
                  onChange={(event) => setForm({ ...form, [field]: event.target.value })}
                />
              </label>
            ))}
            <label className="text-body-small grid gap-1">
              Industry
              <select value={form.industry} onChange={(event) => setForm({ ...form, industry: event.target.value as Industry })} className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3">
                {industryOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="text-body-small grid gap-1">
              Notes
              <textarea
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
                className="min-h-20 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button disabled={saving}>{saving ? "Saving…" : "Save subcontractor"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
