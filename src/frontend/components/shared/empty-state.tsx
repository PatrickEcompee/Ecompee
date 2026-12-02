import { Inbox } from "lucide-react";

export function EmptyState({
  title = "No records found",
  description,
  className = "",
}: {
  title?: string;
  description?: string;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-raised)]/40 px-4 py-6 text-center ${className}`}
    >
      <Inbox aria-hidden="true" size={18} className="mx-auto text-[var(--muted)]" />
      <p className="text-body-small mt-2 font-medium">{title}</p>
      {description && (
        <p className="text-metadata mx-auto mt-1 max-w-md leading-5 text-[var(--muted)]">
          {description}
        </p>
      )}
    </div>
  );
}
