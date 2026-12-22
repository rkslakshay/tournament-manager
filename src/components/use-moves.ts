import { useLayoutEffect, useRef } from "react";

/**
 * Lets rows glide to their new places when a list changes order, and lights up those that climbed.
 * Put the ref on the element around the rows, and `data-move` with an id on each row.
 */
export function useMoves<T extends HTMLElement>(order: string) {
  const list = useRef<T>(null);
  const last = useRef<{ order: string; tops: Map<string, number> }>(null);
  useLayoutEffect(() => {
    const rows = [...(list.current?.children ?? [])] as HTMLElement[];
    const tops = new Map(rows.map((row) => [row.dataset.move ?? "", row.offsetTop]));
    const before = last.current;
    last.current = { order, tops };
    if (!before || before.order === order) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const easing = "cubic-bezier(0.2, 0.8, 0.2, 1)";
    for (const row of rows) {
      const id = row.dataset.move ?? "";
      const by = (before.tops.get(id) ?? row.offsetTop) - row.offsetTop;
      if (by === 0) continue;
      row.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], {
        duration: 620,
        easing,
      });
      if (by > 0)
        row.animate([{ backgroundColor: "rgb(212 175 98 / 0.38)" }, {}], { duration: 1800 });
    }
  });
  return list;
}
