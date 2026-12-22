interface Props<T extends string> {
  label: string;
  options: ReadonlyArray<{ id: T; label: string }>;
  value: T;
  onChange: (id: T) => void;
  className?: string;
}

/** A choice between a few things that takes effect at once, such as a filter. */
export function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
  className = "",
}: Props<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`flex w-fit max-w-full gap-1 overflow-x-auto rounded-[0.7rem] bg-sunken p-1 ${className}`}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === value}
          onClick={() => onChange(o.id)}
          className="min-h-10 shrink-0 rounded-control px-3.5 text-sm font-semibold text-soft transition hover:text-fg active:scale-[0.97] aria-pressed:bg-surface aria-pressed:text-fg aria-pressed:shadow-card sm:min-h-8 dark:aria-pressed:bg-gold dark:aria-pressed:text-navy"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
