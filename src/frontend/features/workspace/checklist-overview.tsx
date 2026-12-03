"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Archive, Check, CheckSquare, Pencil, Plus, RotateCcw, Save, Trash2, X } from "lucide-react";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import {
  listRequirementTemplates,
  saveRequirementTemplate,
  type RequirementItem,
  type RequirementTemplate,
} from "@/frontend/services/requirements";
import { industryOptions, type Industry, type IndustryOption } from "@/shared/validations/industry";
import { createIndustry, listIndustries, updateIndustry } from "@/frontend/services/industries";

const field =
  "h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-body-small text-[var(--foreground)]";

export function ChecklistOverview({
  editable,
  organizationId,
  onImport,
  onIndustryCreated,
  onIndustryUpdated,
}: {
  editable: boolean;
  organizationId?: string;
  onImport?: () => void;
  onIndustryCreated?: (option: IndustryOption) => void;
  onIndustryUpdated?: (option: IndustryOption) => void;
}) {
  const [templates, setTemplates] = useState<RequirementTemplate[]>([]);
  const [industry, setIndustry] = useState<Industry>("construction");
  const [loading, setLoading] = useState(Boolean(organizationId));
  const [loadFailed, setLoadFailed] = useState(false);
  const [industries, setIndustries] = useState<IndustryOption[]>([...industryOptions]);
  const [newIndustryName, setNewIndustryName] = useState("");
  const [addingIndustry, setAddingIndustry] = useState(false);
  const [editingIndustryId, setEditingIndustryId] = useState("");
  const [industryNameDraft, setIndustryNameDraft] = useState("");
  const selectedTemplate = useMemo(
    () => templates.find((template) => template.industry === industry),
    [industry, templates],
  );

  useEffect(() => {
    if (!organizationId) return;
    void Promise.all([listRequirementTemplates(organizationId), listIndustries(organizationId)])
      .then(([payload, industryPayload]) => {
        setTemplates(payload.templates);
        setIndustries(industryPayload.industries);
        setLoadFailed(false);
      })
      .catch((error) => {
        setLoadFailed(true);
        toast.error(error instanceof Error ? error.message : "Requirements could not be loaded.");
      })
      .finally(() => setLoading(false));
  }, [organizationId]);

  function update(id: string, change: Partial<RequirementItem>) {
    setTemplates((current) =>
      current.map((template) =>
        template.id !== selectedTemplate?.id
          ? template
          : {
              ...template,
              requirements: template.requirements.map((item) =>
                item.id === id ? { ...item, ...change } : item,
              ),
            },
      ),
    );
  }

  function add() {
    if (!selectedTemplate) return;
    setTemplates((current) =>
      current.map((template) =>
        template.id !== selectedTemplate.id
          ? template
          : {
              ...template,
              requirements: [
                ...template.requirements,
                { id: `draft-${Date.now()}`, name: "", scope: "company" },
              ],
            },
      ),
    );
  }

  async function save() {
    if (!organizationId || !selectedTemplate) return;
    try {
      const payload = await saveRequirementTemplate(
        organizationId,
        selectedTemplate.id,
        selectedTemplate.requirements.map(({ name, scope }) => ({ name, scope })),
      );
      setTemplates((current) =>
        current.map((template) =>
          template.id === selectedTemplate.id ? payload.template : template,
        ),
      );
      toast.success("Checklist saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Checklist could not be saved. Try again.");
    }
  }

  async function addIndustry() {
    if (!organizationId || !newIndustryName.trim()) return;
    setAddingIndustry(true);
    try {
      const payload = await createIndustry(organizationId, newIndustryName.trim());
      setIndustries((current) =>
        current.some((item) => item.value === payload.industry.value)
          ? current
          : [...current, payload.industry],
      );
      onIndustryCreated?.(payload.industry);
      const templatesPayload = await listRequirementTemplates(organizationId);
      setTemplates(templatesPayload.templates);
      setIndustry(payload.industry.value);
      setNewIndustryName("");
      toast.success("Industry added.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Industry could not be added.");
    } finally {
      setAddingIndustry(false);
    }
  }

  async function rename(option: IndustryOption) {
    if (!organizationId || !option.id || !industryNameDraft.trim()) return;
    try {
      const payload = await updateIndustry(organizationId, option.id, { name: industryNameDraft.trim() });
      setIndustries((current) => current.map((item) => item.id === option.id ? payload.industry : item));
      onIndustryUpdated?.(payload.industry);
      setEditingIndustryId("");
      toast.success("Industry renamed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Industry could not be renamed.");
    }
  }

  async function setArchived(option: IndustryOption, archived: boolean) {
    if (!organizationId || !option.id) return;
    try {
      const payload = await updateIndustry(organizationId, option.id, { archived });
      setIndustries((current) => current.map((item) => item.id === option.id ? payload.industry : item));
      onIndustryUpdated?.(payload.industry);
      toast.success(archived ? "Industry archived." : "Industry restored.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Industry status could not be updated.");
    }
  }

  const selectedLabel = industries.find((option) => option.value === industry)?.label ?? industry;
  const selectedIndustry = industries.find((option) => option.value === industry);
  const selectedArchived = selectedIndustry?.status === "archived";
  return (
    <>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">INDUSTRY REQUIREMENTS</p>
          <h1>Checklists</h1>
          <p>Select an industry to view and customize its document requirements.</p>
        </div>
        <div className="flex gap-2">
          {editable && onImport && (
            <button type="button" onClick={onImport} className="text-button rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              Import templates
            </button>
          )}
          {editable && (
            <button type="button" onClick={() => void save()} disabled={!selectedTemplate || selectedArchived} className="text-button inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-[#061626] disabled:opacity-50">
              <Save size={15} /> Save checklist
            </button>
          )}
        </div>
      </div>
      <div className="grid items-stretch gap-3 md:grid-cols-[240px_1fr]">
        <nav aria-label="Industry checklists" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <h2 className="text-card-title px-2 pt-2 font-semibold">Industries</h2>
          <p className="text-body-small px-2 py-2 text-[var(--muted)]">{templates.length} templates</p>
          {industries.map((option) => {
            const template = templates.find((item) => item.industry === option.value);
            return (
              <div key={option.value} className={`mb-1 rounded-xl ${industry === option.value ? "bg-green-950" : ""}`}>
                <div className="flex items-center gap-1">
                  {editingIndustryId === option.id ? (
                    <form className="flex min-w-0 flex-1 gap-1 p-2" onSubmit={(event) => { event.preventDefault(); void rename(option); }}>
                      <input autoFocus className={field} value={industryNameDraft} onChange={(event) => setIndustryNameDraft(event.target.value)} maxLength={80} aria-label="Industry name" />
                      <button type="submit" aria-label="Save industry name" className="rounded-lg px-2 text-[var(--accent)]"><Check size={15} /></button>
                      <button type="button" aria-label="Cancel rename" onClick={() => setEditingIndustryId("")} className="rounded-lg px-2 text-[var(--muted)]"><X size={15} /></button>
                    </form>
                  ) : (
                    <button type="button" onClick={() => setIndustry(option.value)} className={`text-body-small flex min-w-0 flex-1 items-center gap-2 rounded-xl px-3 py-3 text-left ${industry === option.value ? "text-[var(--accent)]" : "text-[var(--muted)]"}`}>
                      <CheckSquare size={14} />
                      <span className="flex-1 truncate">{option.label}{option.status === "archived" ? " (Archived)" : ""}</span>
                      {template?.requirements.length ?? 0}
                    </button>
                  )}
                  {editable && option.custom && option.id && editingIndustryId !== option.id && (
                    <div className="flex pr-2">
                      <button type="button" aria-label={`Rename ${option.label}`} title="Rename" onClick={() => { setEditingIndustryId(option.id!); setIndustryNameDraft(option.label); }} className="rounded-lg p-2 text-[var(--muted)] hover:text-[var(--foreground)]"><Pencil size={14} /></button>
                      <button type="button" aria-label={`${option.status === "archived" ? "Restore" : "Archive"} ${option.label}`} title={option.status === "archived" ? "Restore" : "Archive"} onClick={() => void setArchived(option, option.status !== "archived")} className="rounded-lg p-2 text-[var(--muted)] hover:text-[var(--foreground)]">{option.status === "archived" ? <RotateCcw size={14} /> : <Archive size={14} />}</button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {editable && (
            <form className="mt-3 border-t border-[var(--border)] pt-3" onSubmit={(event) => { event.preventDefault(); void addIndustry(); }}>
              <label className="text-body-small mb-2 block text-[var(--muted)]" htmlFor="new-industry">Add an industry</label>
              <input id="new-industry" className={field} value={newIndustryName} onChange={(event) => setNewIndustryName(event.target.value)} maxLength={80} placeholder="e.g. Hospitality" />
              <button type="submit" disabled={addingIndustry || newIndustryName.trim().length < 2} className="text-body-small mt-2 w-full rounded-xl border border-[var(--border)] px-3 py-2 disabled:opacity-50">{addingIndustry ? "Adding…" : "Add industry"}</button>
            </form>
          )}
          {templates.length === 0 && (
            <EmptyState className="mt-3" title={loading ? "Loading templates" : loadFailed ? "No templates to show" : "No templates configured"} />
          )}
        </nav>
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-card-title font-semibold">{selectedLabel} requirements</h2>
              <p className="text-body-small mt-2 text-[var(--muted)]">
                {selectedArchived
                  ? "Archived industry; existing records are preserved. Restore it to edit its checklist or assign it to new records."
                  : `${selectedTemplate?.requirements.length ?? 0} editable requirements`}
                {selectedTemplate ? ` · used by ${selectedTemplate.usedBy} active contractors` : ""}
              </p>
            </div>
            {editable && <button type="button" onClick={add} disabled={!selectedTemplate || selectedArchived} className="text-body-small inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 disabled:opacity-50"><Plus size={14} /> Add requirement</button>}
          </div>
          <div className="mt-4 space-y-2">
            {selectedTemplate?.requirements.map((row) => (
              <div key={row.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3">
                <div className="grid gap-2 sm:grid-cols-[minmax(180px,1fr)_180px_auto]">
                  <input aria-label="Requirement name" disabled={!editable || selectedArchived} className={field} value={row.name} onChange={(event) => update(row.id, { name: event.target.value })} maxLength={160} placeholder="Document requirement" />
                  <select aria-label="Evidence owner" disabled={!editable || selectedArchived} className={field} value={row.scope} onChange={(event) => update(row.id, { scope: event.target.value as RequirementItem["scope"] })}>
                    <option value="company">Company evidence</option>
                    <option value="worker">Worker evidence</option>
                  </select>
                  {editable && !selectedArchived && <button type="button" aria-label={`Remove ${row.name || "requirement"}`} onClick={() => setTemplates((current) => current.map((template) => template.id !== selectedTemplate.id ? template : { ...template, requirements: template.requirements.filter((item) => item.id !== row.id) }))} className="rounded-xl border border-[var(--border)] px-3"><Trash2 size={14} /></button>}
                </div>
              </div>
            ))}
          </div>
          {(selectedTemplate?.requirements.length ?? 0) === 0 && <EmptyState className="mt-4" title={loading ? "Loading requirements" : "No requirements configured"} description={selectedArchived ? "Restore this industry to edit its checklist." : `${selectedLabel} requirements can be added when reviewed.`} />}
        </section>
      </div>
    </>
  );
}
