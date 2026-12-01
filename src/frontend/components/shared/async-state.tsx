import { cn } from "@/shared/utils/cn";

export function LoadingState({
  label = "Loading",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn("border-border bg-surface text-muted rounded-xl border p-5 text-body", className)}
    >
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="bg-surface-raised h-4 w-36 animate-pulse rounded" />
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="border-border rounded-2xl border border-dashed px-6 py-10 text-center">
      <h3 className="text-foreground font-semibold">{title}</h3>
      <p className="text-muted mt-2 text-body">{description}</p>
    </div>
  );
}

export function ErrorState({
  message = "Something went wrong. Please try again.",
}: {
  message?: string;
}) {
  return (
    <p
      role="alert"
      className="border-danger/30 bg-danger/10 text-danger rounded-xl border px-4 py-3 text-body"
    >
      {message}
    </p>
  );
}
