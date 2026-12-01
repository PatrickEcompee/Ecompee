import type { HTMLAttributes } from "react";
import { cn } from "@/shared/utils/cn";

const tones = {
  neutral: "border-border bg-surface-raised text-muted",
  success: "border-success/20 bg-success/10 text-success",
  warning: "border-warning/20 bg-warning/10 text-warning",
  danger: "border-danger/20 bg-danger/10 text-danger",
} as const;

export function Badge({
  className,
  tone = "neutral",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof tones }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 text-chip",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
