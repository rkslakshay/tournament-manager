import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { useEarlyChange } from "@/components/use-early-change";
import { cn } from "@/lib/cn";

/** 16px text on phones: iPhones zoom the page when a smaller field is focused. */
export const inputClass =
  "h-11 w-full rounded-control border border-field bg-surface px-3 text-base text-fg transition-colors placeholder:text-muted hover:border-soft aria-invalid:animate-nudge aria-invalid:border-danger aria-invalid:ring-1 aria-invalid:ring-danger sm:h-10 sm:text-sm";

interface FieldProps {
  label: string;
  hint?: ReactNode;
  error?: string;
  children: (id: string, describedBy: string | undefined) => ReactNode;
}

/** A labelled form control with an optional hint and error message wired up for screen readers. */
export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      {children(id, describedBy)}
      {hint && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="animate-rise text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const field = useEarlyChange<HTMLInputElement>(props);
  return <input ref={field} className={cn(inputClass, className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  const field = useEarlyChange<HTMLSelectElement>(props);
  return <select ref={field} className={cn(inputClass, className)} {...props} />;
}
