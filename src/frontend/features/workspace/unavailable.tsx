import { CircleAlert } from "lucide-react";

export function WorkspaceUnavailable({ title }: { title: string }) {
  return (
    <>
      <section className="workspace-page-heading" aria-labelledby="workspace-unavailable-title">
        <div>
          <p className="eyebrow">WORKSPACE</p>
          <h1 id="workspace-unavailable-title">{title}</h1>
          <p>This area is not connected to a production workflow yet.</p>
        </div>
      </section>
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <span className="inline-flex rounded-xl bg-[var(--surface-raised)] p-3 text-[var(--muted)]">
          <CircleAlert size={18} />
        </span>
        <h2 className="text-card-title mt-4 font-semibold">Data unavailable</h2>
        <p className="text-body-small mt-2 max-w-xl leading-5 text-[var(--muted)]">
          This screen will show live workspace information when its authorized service is available.
          No records or changes are stored from this screen.
        </p>
      </section>
    </>
  );
}
