/** How far along something is. The numbers stand next to it in words. */
export function Progress({
  done,
  of,
  className = "",
}: {
  done: number;
  of: number;
  className?: string;
}) {
  return (
    <div aria-hidden className={`h-1.5 overflow-hidden rounded-full bg-sunken ${className}`}>
      <div
        className="h-full origin-left animate-fill rounded-full bg-gold transition-transform duration-700"
        style={{ transform: `scaleX(${of > 0 ? done / of : 0})` }}
      />
    </div>
  );
}
