"use client";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { apiRequest, jsonBody } from "@/frontend/lib/api-client";
import { Button } from "@/frontend/components/ui/button";
import { apiRoutes } from "@/shared/routes/api";

type Requirement = {
  id?: string;
  name: string;
  type: "Insurance" | "Training" | "Qualification" | "Other record";
  scope: "company" | "worker";
  noExpiry: boolean;
  renewalMonths?: number;
};
type Template = { id: string; trade: string; requirements: Requirement[] };
const kinds: Requirement["type"][] = ["Insurance", "Training", "Qualification", "Other record"];

export function AdminRequirements() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selected, setSelected] = useState("");
  const [trade, setTrade] = useState("");
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const result = await apiRequest<{ templates: Template[] }>(apiRoutes.admin.requirementLibrary, {
      cache: "no-store",
    });
    setTemplates(result.templates);
    if (!selected && result.templates[0]) choose(result.templates[0]);
  }
  function choose(template: Template) {
    setSelected(template.id);
    setTrade(template.trade);
    setRequirements(
      template.requirements.map((item) => ({
        name: item.name,
        type: item.type,
        scope: item.scope,
        noExpiry: item.noExpiry,
        renewalMonths: item.renewalMonths,
      })),
    );
  }
  useEffect(() => {
    let active = true;

    void apiRequest<{ templates: Template[] }>(apiRoutes.admin.requirementLibrary, {
      cache: "no-store",
    })
      .then(({ templates: loadedTemplates }) => {
        if (!active) return;

        setTemplates(loadedTemplates);
        const firstTemplate = loadedTemplates[0];
        if (firstTemplate) {
          setSelected(firstTemplate.id);
          setTrade(firstTemplate.trade);
          setRequirements(
            firstTemplate.requirements.map((item) => ({
              name: item.name,
              type: item.type,
              scope: item.scope,
              noExpiry: item.noExpiry,
              renewalMonths: item.renewalMonths,
            })),
          );
        }
      })
      .catch(() => {
        if (active) setNotice("Requirement library could not be loaded.");
      });

    return () => {
      active = false;
    };
  }, []);

  function update(index: number, patch: Partial<Requirement>) {
    setRequirements((current) =>
      current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }
  async function save() {
    setBusy(true);
    setNotice("");
    try {
      const result = await apiRequest<{ template: Template }>(
        selected
          ? apiRoutes.admin.requirementTemplate(selected)
          : apiRoutes.admin.requirementLibrary,
        {
          method: selected ? "PUT" : "POST",
          body: jsonBody({ trade, requirements }),
        },
      );
      await refresh();
      choose(result.template);
      setNotice("Platform requirement template saved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Template could not be saved.");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!selected) return;
    setBusy(true);
    setNotice("");
    try {
      await apiRequest(apiRoutes.admin.requirementTemplate(selected), { method: "DELETE" });
      setSelected("");
      setTrade("");
      setRequirements([]);
      await refresh();
      setNotice("Platform template removed.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Template could not be removed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-body-small font-semibold tracking-[.13em] text-[var(--muted)]">
            PLATFORM CONFIGURATION
          </p>
          <h1 className="text-dashboard-title mt-2">Requirement library</h1>
          <p className="text-body mt-2 text-[var(--muted)]">
            Maintain ECOMPEE starter templates available to contractor workspaces.
          </p>
        </div>
        <Button
          onClick={() => {
            setSelected("");
            setTrade("");
            setRequirements([]);
          }}
        >
          <Plus size={15} /> New template
        </Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <section className="rounded-dashboard-card border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="font-semibold">Trades</h2>
          <div className="mt-3 space-y-1">
            {templates.map((item) => (
              <button
                key={item.id}
                onClick={() => choose(item)}
                className={`text-body-small w-full rounded-lg px-3 py-2 text-left ${selected === item.id ? "bg-green-950/70 text-white" : "text-[var(--muted)] hover:bg-[var(--surface-raised)]"}`}
              >
                {item.trade}
                <small className="float-right">{item.requirements.length}</small>
              </button>
            ))}
          </div>
        </section>
        <section className="rounded-dashboard-card space-y-4 border border-[var(--border)] bg-[var(--surface)] p-4">
          <label className="text-label block">
            Trade or activity
            <input
              className="mt-2 h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3"
              value={trade}
              onChange={(e) => setTrade(e.target.value)}
              maxLength={80}
            />
          </label>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Requirements</h2>
            <Button
              variant="secondary"
              onClick={() =>
                setRequirements((items) => [
                  ...items,
                  { name: "", type: "Other record", scope: "company", noExpiry: true },
                ])
              }
            >
              <Plus size={14} /> Add requirement
            </Button>
          </div>
          {requirements.map((item, index) => (
            <div
              key={index}
              className="grid gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3 md:grid-cols-[1fr_160px_130px_auto_auto_auto]"
            >
              <input
                aria-label="Requirement name"
                className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3"
                value={item.name}
                onChange={(e) => update(index, { name: e.target.value })}
                maxLength={160}
              />
              <select
                aria-label="Requirement type"
                className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3"
                value={item.type}
                onChange={(e) => update(index, { type: e.target.value as Requirement["type"] })}
              >
                {kinds.map((kind) => (
                  <option key={kind}>{kind}</option>
                ))}
              </select>
              <select
                aria-label="Evidence owner"
                className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3"
                value={item.scope}
                onChange={(e) => update(index, { scope: e.target.value as Requirement["scope"] })}
              >
                <option value="company">Company</option>
                <option value="worker">Worker</option>
              </select>
              <label className="text-body-small flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={item.noExpiry}
                  onChange={(e) => update(index, { noExpiry: e.target.checked })}
                />
                No expiry
              </label>
              {!item.noExpiry && (
                <input
                  aria-label="Renewal months"
                  type="number"
                  min={1}
                  max={120}
                  className="h-10 w-24 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2"
                  value={item.renewalMonths ?? ""}
                  onChange={(e) => update(index, { renewalMonths: Number(e.target.value) })}
                />
              )}
              <button
                aria-label="Remove requirement"
                onClick={() => setRequirements((items) => items.filter((_, i) => i !== index))}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <div className="flex justify-between">
            <Button variant="secondary" disabled={!selected || busy} onClick={() => void remove()}>
              <Trash2 size={14} /> Delete template
            </Button>
            <Button disabled={busy || !trade.trim()} onClick={() => void save()}>
              <Save size={14} /> Save template
            </Button>
          </div>
          {notice && (
            <p role="status" className="text-body-small text-[var(--accent)]">
              {notice}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
