"use client";
import Link from "next/link";
import { useState } from "react";
import { CalendarClock, Plus, Search } from "lucide-react";
import { useMockWorkspace } from "./mock-workspace-provider";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import { StatusBadge } from "./data-grid";

export function WorkersOverview({ basePath, canAdd, onAdd, onImport }: { basePath: string; canAdd: boolean; onAdd: () => void; onImport?: () => void }) {
  const { state } = useMockWorkspace();
  const [query, setQuery] = useState("");
  const [trade, setTrade] = useState("All trades");
  const [filter, setFilter] = useState("All");
  const workers = state.workers.filter(w => w.status === "Active").map(worker => {
    const docs = state.documents.filter(doc => doc.owner === worker.name);
    const missing = docs.filter(doc => ["Missing", "Requested"].includes(doc.status)).length;
    const awaiting = docs.filter(doc => doc.status === "Awaiting Review").length;
    const expiry = docs.find(doc => ["Expired", "Expiring"].includes(doc.status));
    const status = docs.length === 0 ? "Active" : expiry?.status === "Expired" ? "Expired" : awaiting ? "Awaiting Review" : missing ? "Action Needed" : expiry ? "Expiring" : "On Track";
    return { ...worker, docs, missing, awaiting, expiry, status };
  }).filter(w => `${w.name} ${w.trade} ${w.company}`.toLowerCase().includes(query.toLowerCase()) && (trade === "All trades" || w.trade === trade) && (filter === "All" || w.status === filter));
  const statuses = ["All", "Active", "On Track", "Action Needed", "Awaiting Review"];
  return <><div className="workspace-page-heading"><div><p className="eyebrow">WORKFORCE EVIDENCE</p><h1>Workers</h1><p>Each worker is linked to a subcontractor. Training certificates stay separate from company insurance records.</p></div><div className="flex gap-2">{canAdd&&onImport&&<button type="button" onClick={onImport} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-button">Import records</button>}{canAdd && <button type="button" onClick={onAdd} className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-button text-[#061626]"><Plus size={16}/> Add worker</button>}</div></div>
  <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3"><label className="relative min-w-[180px] flex-1"><Search className="absolute top-3 left-3 text-[var(--muted)]" size={15}/><input aria-label="Search workers" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search worker, trade or subcontractor" className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] pl-9 text-body-small outline-none focus:border-[var(--accent)]"/></label><select aria-label="Trade" value={trade} onChange={e=>setTrade(e.target.value)} className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-body-small"><option>All trades</option>{Array.from(new Set(state.workers.map(w=>w.trade))).map(t=><option key={t}>{t}</option>)}</select><div className="flex flex-wrap gap-1 rounded-xl bg-[var(--surface-raised)] p-1">{statuses.map(s=><button type="button" key={s} onClick={()=>setFilter(s)} className={`rounded-full px-3 py-2 text-filter ${filter===s ? "bg-[var(--accent)] text-[#061626]" : "text-[var(--muted)]"}`}>{s}</button>)}</div></div>
  <p className="my-4 text-body-small text-[var(--muted)]">{workers.length} workers shown</p><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{workers.map(w=><article key={w.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><div className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-raised)] text-body-small font-semibold text-[var(--accent)]">{w.name.split(" ").map(part=>part[0]).slice(0,2).join("")}</span><span className="min-w-0 flex-1"><strong className="block truncate text-body-small">{w.name}</strong><small className="text-metadata text-[var(--muted)]">{w.role}</small></span><StatusBadge status={w.status}/></div><p className="mt-4 truncate text-metadata text-[var(--muted)]">{w.company} · {w.trade}</p><div className="mt-4 grid grid-cols-3 gap-2">{[["Requirements",w.docs.length],["Missing",w.missing],["Awaiting",w.awaiting]].map(([label,value])=><div key={label}><span className="block text-caption text-[var(--muted)] uppercase">{label}</span><strong className="mt-1 block text-body">{value}</strong></div>)}</div><div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-3 text-metadata text-[var(--muted)]"><span className="inline-flex items-center gap-1"><CalendarClock size={12}/>{w.expiry?.expiry ?? "No expiry shown"}</span><Link className="text-[var(--accent)]" href={`${basePath}/workers/${w.id}`}>Open ↗</Link></div></article>)}</div>{workers.length===0 && <EmptyState description="No workers match the selected filters." />}</>;
}
