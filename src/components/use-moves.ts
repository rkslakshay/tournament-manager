import { useLayoutEffect, useRef } from "react";
import { play } from "@/lib/motion";

/** How long an arrow says which way a row went. */
const ARROW_MS = 6000;

/**
 * Lets rows glide to their new places when a list changes order or loses a row. With `ranked`, those
 * that climbed pass over the others in gold, and `data-moved` marks both ways for a few seconds.
 * Put the ref on the element around the rows, and `data-move` with an id on each row.
 */
export function useMoves<T extends HTMLElement>(order: string, ranked = false) {
  const list = useRef<T>(null);
  const last = useRef<{ order: string; tops: Map<string, number> }>(null);
  const arrows = useRef<ReturnType<typeof setTimeout>>(undefined);
  useLayoutEffect(() => {
    const rows = [...(list.current?.children ?? [])] as HTMLElement[];
    // Counted from the first row: what the browser counts from changes while the page moves in.
    const top = (row: HTMLElement) => row.offsetTop - (rows[0]?.offsetTop ?? 0);
    const tops = new Map(rows.map((row) => [row.dataset.move ?? "", top(row)]));
    const before = last.current;
    last.current = { order, tops };
    if (!before || before.order === order) return;
    clearTimeout(arrows.current);
    if (ranked)
      arrows.current = setTimeout(() => rows.forEach((row) => delete row.dataset.moved), ARROW_MS);
    for (const row of rows) {
      const id = row.dataset.move ?? "";
      const by = (before.tops.get(id) ?? top(row)) - top(row);
      delete row.dataset.moved;
      // Being put elsewhere in the list would start its entrance again.
      if (before.tops.has(id)) row.style.animation = "none";
      if (by === 0) continue;
      const climbed = ranked && by > 0;
      play(
        row,
        [
          { transform: `translateY(${by}px)`, zIndex: climbed ? 1 : 0 },
          { transform: "none", zIndex: climbed ? 1 : 0 },
        ],
        { duration: 820, easing: "cubic-bezier(0.5, 0, 0.15, 1)" },
      );
      if (climbed)
        play(
          row,
          [
            { backgroundColor: "color-mix(in srgb, var(--color-gold) 42%, var(--surface))" },
            {
              backgroundColor: "color-mix(in srgb, var(--color-gold) 42%, var(--surface))",
              offset: 0.4,
            },
            {},
          ],
          { duration: 2400, easing: "linear" },
        );
      if (ranked) row.dataset.moved = by > 0 ? "up" : "down";
    }
  });
  return list;
}
