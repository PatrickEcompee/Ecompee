"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, ClipboardCheck, Download, FileClock, Search, Users } from "lucide-react";
import { useMockWorkspace } from "./mock-workspace-provider";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import { StatusBadge } from "./data-grid";

const surface = "rounded-2xl border border-[var(--border)] bg-[var(--surface)]";
const select = "h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-body-small text-[var(--foreground)]";
export function DocumentsOverview({ basePath, review }: { basePath: string; review: boolean }) {
  const { state } = useMockWorkspace();
  const [query,setQuery] = useState("");
  const [owner,setOwner] = useState("All");
  const [status,setStatus] = useState(review ? "Awaiting Review" : "All statuses");
  const statuses = review ? ["Awaiting Review", "Accepted", "Rejected", "All decisions"] : ["All statuses", "Missing", "Requested", "Awaiting Review", "Accepted", "Rejected", "Expiring", "Expired", "Not Applicable"];
  const documents = state.documents.filter(doc => `${doc.type} ${doc.owner} ${doc.filename}`.toLowerCase().includes(query.toLowerCase()) && (owner === "All" || doc.ownerType === owner) && (["All statuses", "All decisions"].includes(status) || doc.status === status));
  const metrics = [
    { label: "Awaiting review", value: state.documents.filter(d=>d.status === "Awaiting Review").length, detail:"Current queue", icon:ClipboardCheck },
    { label: "Submitted today", value: 0, detail:"No submissions today", icon:FileClock },
    { label: "Rejected", value: state.documents.filter(d=>d.status === "Rejected").length, detail:"Replacement requested", icon:FileClock },
    { label: "Reviewers", value: state.team.filter(u=>u.role === "Reviewer").length, detail:"With review access", icon:Users },
  ];
  function exportCsv() {
    const cells = (value:string) => `"${value.replace(/"/g, '""')}"`;
    const csv = [["Document","Owner","Owner type","Status","Submitted","Expiry"], ...documents.map(d=>[d.type,d.owner,d.ownerType,d.status,d.uploaded,d.expiry])].map(row=>row.map(cells).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "documents.csv"; link.click(); URL.revokeObjectURL(url);
  }
  return <><div className="workspace-page-heading"><div><p className="eyebrow">{review ? "HUMAN DECISIONS ONLY" : "EVIDENCE LIBRARY"}</p><h1>{review ? "Review Queue" : "Documents"}</h1><p>{review ? "Every uploaded document waits here until a reviewer accepts or rejects it. A successful upload never means accepted." : "Every company and worker requirement, with review status and expiry in one place."}</p></div>{!review && <button type="button" onClick={exportCsv} disabled={documents.length===0} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-3 text-body-small disabled:cursor-not-allowed disabled:opacity-50"><Download size={15}/> Export CSV</button>}</div>
  {review && <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{metrics.map(({label,value,detail,icon:Icon},i)=><div key={label} className={`${surface} p-4 ${i===0 ? "border-[#275c18] bg-[#0d2827]" : ""}`}><div className="flex justify-between gap-2"><span className="text-metadata font-semibold tracking-[.1em] text-[var(--muted)] uppercase">{label}</span><span className={`rounded-xl p-2 ${i===0 ? "bg-[var(--accent)] text-[#061626]" : "bg-[var(--surface-raised)] text-[var(--accent)]"}`}><Icon size={15}/></span></div><strong className="mt-3 block text-3xl">{value}</strong><p className="mt-2 text-body-small text-[var(--muted)]">{detail}</p></div>)}</div>}
  <section className={`${surface} p-3`}><div className="flex flex-wrap gap-2"><label className="min-w-[200px] flex-1"><span className="mb-1 block text-caption tracking-[.1em] text-[var(--muted)] uppercase">Search</span><span className="relative block"><Search size={14} className="absolute top-3 left-3 text-[var(--muted)]"/><input aria-label="Search documents" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search document, worker or subcontractor" className={`${select} w-full pl-9`}/></span></label>{!review && <label><span className="mb-1 block text-caption tracking-[.1em] text-[var(--muted)] uppercase">Owner</span><select className={select} value={owner} onChange={e=>setOwner(e.target.value)}><option>All</option><option>Company</option><option>Worker</option></select></label>}</div><div className="mt-3"><span className="mb-1 block text-caption tracking-[.1em] text-[var(--muted)] uppercase">{review ? "Decision" : "Review status"}</span><div className="flex flex-wrap gap-1">{statuses.map(s=><button key={s} type="button" onClick={()=>setStatus(s)} className={`rounded-full px-3 py-2 text-filter ${status===s ? "bg-[var(--accent)] text-[#061626]" : "border border-[var(--border)] bg-[var(--surface-raised)] text-[var(--muted)]"}`}>{s}</button>)}</div></div></section>
  <p className="my-4 text-body-small text-[var(--muted)]">{documents.length} documents · {state.documents.filter(d=>d.status === "Awaiting Review").length} awaiting review</p><div className={`${surface} overflow-x-auto`}><table className="w-full min-w-[720px] text-left"><thead><tr className="border-b border-[var(--border)]">{["Document","Owner","Type","Status","Submitted","Expiry", ""].map(h=><th key={h} className="px-4 py-3 text-caption font-semibold tracking-[.1em] text-[var(--muted)] uppercase">{h}</th>)}</tr></thead><tbody>{documents.map(doc=><tr key={doc.id} className="border-b border-[var(--border)]/50"><td className="px-4 py-4 text-body-small"><Link className="hover:text-[var(--accent)]" href={`${basePath}/documents/${doc.id}`}>{doc.type}</Link><small className="mt-1 block text-metadata text-[var(--muted)]">{doc.filename || "No file"}</small></td><td className="px-4 text-metadata text-[var(--muted)]">{doc.owner}<small className="mt-1 block">{doc.ownerType} evidence</small></td><td className="px-4 text-metadata text-[var(--muted)]">{doc.ownerType}</td><td className="px-4"><StatusBadge status={doc.status}/></td><td className="px-4 text-metadata text-[var(--muted)]">{doc.uploaded}</td><td className="px-4 text-metadata text-[var(--muted)]">{doc.expiry}</td><td className="px-4"><Link href={`${basePath}/documents/${doc.id}`} aria-label={`Open ${doc.type}`}><ArrowUpRight size={14}/></Link></td></tr>)}</tbody></table>{documents.length===0 && <EmptyState className="m-4" />}</div></>;
}
