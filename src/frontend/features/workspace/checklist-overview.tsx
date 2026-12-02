"use client";

import { useEffect, useState } from "react";
import { CheckSquare, Plus, Save, Trash2 } from "lucide-react";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import {
  createRequirementTemplate,
  listRequirementTemplates,
  saveRequirementTemplate,
} from "@/frontend/services/requirements";

type Item = {
  id: string;
  name: string;
  category: string;
  scope: "company" | "worker";
  noExpiry: boolean;
  months: string;
};
type Template = {
  id: string;
  trade: string;
  isStarter: boolean;
  requirements: Item[];
  usedBy: number;
};
const field =
  "h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-body-small text-[var(--foreground)]";

export function ChecklistOverview({
  editable,
  organizationId,
  onImport,
}: {
  editable: boolean;
  organizationId?: string;
  onImport?: () => void;
}) {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [trade, setTrade] = useState("");
  const [newTrade, setNewTrade] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(Boolean(organizationId));
  const rows = templates.find((template) => template.trade === trade)?.requirements ?? [];
  const selectedTemplate = templates.find((template) => template.trade === trade);

  useEffect(() => {
    if (!organizationId) return;
    const load = async () => {
      try {
        const payload = await listRequirementTemplates(organizationId);
        const loaded = payload.templates.map((template) => ({
          ...template,
          requirements: template.requirements.map((item) => ({
            id: item.id,
            name: item.name,
            category: item.type,
            scope: item.scope,
            noExpiry: item.noExpiry,
            months: item.renewalMonths ? String(item.renewalMonths) : "",
          })),
        }));
        setTemplates(loaded);
        setTrade((current) => current || loaded[0]?.trade || "");
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Requirements could not be loaded.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [organizationId]);

  function update(id: string, change: Partial<Item>) {
    setTemplates((current) =>
      current.map((template) =>
        template.trade !== trade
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
    if (!trade) return;
    setTemplates((current) =>
      current.map((template) =>
        template.trade !== trade
          ? template
          : {
              ...template,
              requirements: [
                ...template.requirements,
                {
                  id: `draft-${Date.now()}`,
                  name: "New requirement",
                  category: "Other record",
                  scope: "company",
                  noExpiry: true,
                  months: "",
                },
              ],
            },
      ),
    );
  }

  async function createTrade() {
    const value = newTrade.trim();
    if (!value) return;
    if (!organizationId) {
      setNotice("Trade templates can only be created in an authenticated workspace.");
      return;
    }
    try {
      const payload = await createRequirementTemplate(organizationId, value);
      setTemplates((current) =>
        [...current, { ...payload.template, requirements: [] }].sort((a, b) =>
          a.trade.localeCompare(b.trade),
        ),
      );
      setTrade(payload.template.trade);
      setNewTrade("");
      setNotice("Trade template created.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Trade template could not be created. Try again.",
      );
    }
  }

  async function save() {
    if (!selectedTemplate) return;
    if (!organizationId) {
      setNotice("Checklist changes are only saved in an authenticated workspace.");
      return;
    }
    try {
      const payload = await saveRequirementTemplate(
        organizationId,
        selectedTemplate.id,
        rows.map((item) => ({
          name: item.name,
          type: item.category,
          scope: item.scope,
          noExpiry: item.noExpiry,
          ...(!item.noExpiry && item.months ? { renewalMonths: Number(item.months) } : {}),
        })),
      );
      const saved = payload.template.requirements;
      setTemplates((current) =>
        current.map((template) =>
          template.id !== selectedTemplate.id
            ? template
            : {
                ...template,
                requirements: saved.map((item) => ({
                  id: item.id,
                  name: item.name,
                  category: item.type,
                  scope: item.scope,
                  noExpiry: item.noExpiry,
                  months: item.renewalMonths ? String(item.renewalMonths) : "",
                })),
              },
        ),
      );
      setNotice("Checklist saved.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Checklist could not be saved. Try again.",
      );
    }
  }

  return (
    <>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">REQUIREMENT TEMPLATES</p>
          <h1>Checklists</h1>
          <p>
            Editable requirement templates for each trade or activity. Edit the list before sending
            a request.
          </p>
        </div>
        <div className="flex gap-2">
          {editable && onImport && (
            <button
              type="button"
              onClick={onImport}
              className="text-button inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
            >
              Import templates
            </button>
          )}
          {editable && (
            <button
              type="button"
              onClick={() => void save()}
              disabled={!selectedTemplate}
              className="text-button inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-[#061626] disabled:opacity-50"
            >
              <Save size={15} /> Save checklist
            </button>
          )}
        </div>
      </div>
      <p className="text-metadata mb-4 rounded-xl border border-amber-900/50 bg-amber-950/20 p-4 leading-5 text-[var(--muted)]">
        Starter requirements are editable examples only. They are not legal advice or verified
        statutory requirements. Confirm the final list with the customer or a qualified adviser
        before relying on it.
      </p>
      {notice && (
        <p role="status" className="text-body-small mb-4 text-[var(--muted)]">
          {notice}
        </p>
      )}
      <div className="grid items-stretch gap-3 md:grid-cols-[240px_1fr]">
        <nav
          aria-label="Trade checklists"
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3"
        >
          <h2 className="text-card-title px-2 pt-2 font-semibold">Trades</h2>
          <p className="text-body-small px-2 py-2 text-[var(--muted)]">
            {templates.length} templates
          </p>
          {templates.map((template) => (
            <button
              key={template.id}
              type="button"
              onClick={() => setTrade(template.trade)}
              className={`text-body-small flex w-full items-center gap-2 rounded-xl px-3 py-3 text-left ${trade === template.trade ? "bg-green-950 text-[var(--accent)]" : "text-[var(--muted)]"}`}
            >
              <CheckSquare size={14} />
              <span className="flex-1">{template.trade}</span>
              {template.requirements.length}
            </button>
          ))}
          {templates.length === 0 && (
            <EmptyState
              className="mt-3"
              title={loading ? "Loading templates" : "No trades configured"}
            />
          )}
          {editable && (
            <div className="mt-3 border-t border-[var(--border)] pt-3">
              <label
                className="text-caption mb-2 block font-semibold tracking-[.1em] text-[var(--muted)] uppercase"
                htmlFor="new-trade"
              >
                New trade or activity
              </label>
              <input
                id="new-trade"
                className={field}
                value={newTrade}
                onChange={(event) => setNewTrade(event.target.value)}
                maxLength={80}
                placeholder="e.g. Fire safety"
              />
              <button
                type="button"
                onClick={() => void createTrade()}
                disabled={!newTrade.trim()}
                className="text-body-small mt-2 inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 disabled:opacity-50"
              >
                <Plus size={14} /> New trade template
              </button>
            </div>
          )}
        </nav>
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-card-title font-semibold">
                {trade ? `${trade} requirements` : "Requirements"}
              </h2>
              <p className="text-body-small mt-2 text-[var(--muted)]">
                {rows.length} editable requirements
                {selectedTemplate
                  ? ` · used by ${selectedTemplate.usedBy} active subcontractors`
                  : ""}
              </p>
            </div>
            {editable && (
              <button
                type="button"
                onClick={add}
                disabled={!trade}
                className="text-body-small inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 disabled:opacity-50"
              >
                <Plus size={14} /> Add requirement
              </button>
            )}
          </div>
          <div className="mt-4 space-y-2">
            {rows.map((row) => (
              <div
                key={row.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3"
              >
                <div className="flex gap-2">
                  <input
                    aria-label="Requirement name"
                    disabled={!editable}
                    className={`${field} flex-1`}
                    value={row.name}
                    onChange={(event) => update(row.id, { name: event.target.value })}
                  />
                  <select
                    aria-label="Requirement category"
                    disabled={!editable}
                    className={`${field} max-w-[170px]`}
                    value={row.category}
                    onChange={(event) => update(row.id, { category: event.target.value })}
                  >
                    {["Insurance", "Training", "Qualification", "Other record"].map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Evidence owner"
                    disabled={!editable}
                    className={`${field} max-w-[130px]`}
                    value={row.scope}
                    onChange={(event) =>
                      update(row.id, { scope: event.target.value as Item["scope"] })
                    }
                  >
                    <option value="company">Company</option>
                    <option value="worker">Worker</option>
                  </select>
                  {editable && (
                    <button
                      type="button"
                      aria-label={`Remove ${row.name}`}
                      onClick={() =>
                        setTemplates((current) =>
                          current.map((template) =>
                            template.trade !== trade
                              ? template
                              : {
                                  ...template,
                                  requirements: template.requirements.filter(
                                    (item) => item.id !== row.id,
                                  ),
                                },
                          ),
                        )
                      }
                      className="rounded-xl border border-[var(--border)] px-3"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
                <div className="text-metadata mt-3 flex items-center gap-3 text-[var(--muted)]">
                  <label>
                    <input
                      type="checkbox"
                      checked={row.noExpiry}
                      disabled={!editable}
                      onChange={(event) => update(row.id, { noExpiry: event.target.checked })}
                      className="mr-2 accent-[#70f000]"
                    />
                    No expiry
                  </label>
                  {!row.noExpiry && (
                    <label>
                      Renewal window{" "}
                      <input
                        type="number"
                        min={1}
                        max={120}
                        className="mx-1 w-16 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-1"
                        value={row.months}
                        disabled={!editable}
                        onChange={(event) => update(row.id, { months: event.target.value })}
                      />{" "}
                      months
                    </label>
                  )}
                </div>
              </div>
            ))}
          </div>
          {rows.length === 0 && (
            <EmptyState
              className="mt-4"
              title={loading ? "Loading requirements" : "No requirements configured"}
              description="Add a requirement to start a checklist."
            />
          )}
        </section>
      </div>
    </>
  );
}
