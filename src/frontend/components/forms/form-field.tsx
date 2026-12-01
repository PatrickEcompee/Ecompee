import type { InputHTMLAttributes } from "react";
import { Input } from "@/frontend/components/ui/input";

export function FormField({
  id,
  label,
  description,
  error,
  ...inputProps
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  description?: string;
  error?: string;
}) {
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-foreground text-label">
        {label}
      </label>
      <Input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={[descriptionId, errorId].filter(Boolean).join(" ") || undefined}
        {...inputProps}
      />
      {description && (
        <p id={descriptionId} className="text-muted text-body-small">
          {description}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-danger text-body-small">
          {error}
        </p>
      )}
    </div>
  );
}
