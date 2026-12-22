/** "Live" with a pulse. The word carries the meaning, not the colour. */
export function LiveMark() {
  return (
    <span className="inline-flex items-center gap-1.5 font-bold text-live">
      <span aria-hidden className="size-2 animate-live rounded-full bg-live" />
      Live
    </span>
  );
}
