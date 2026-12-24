import { useLayoutEffect, useRef } from "react";
import { play, T } from "@/lib/motion";

/**
 * Lets the mark of the chosen tab, page or filter glide over from the one chosen before. The mark is
 * a pseudo-element of the chosen control: the line of `.underlined` or the plate of `.pill`.
 */
export function useSlide<E extends HTMLElement>(
  chosen: string | number,
  pseudoElement: "::before" | "::after" = "::after",
) {
  const box = useRef<E>(null);
  const last = useRef<{ left: number; width: number }>(null);
  useLayoutEffect(() => {
    const element = box.current?.querySelector<HTMLElement>(
      '[aria-selected="true"], [aria-current], [aria-pressed="true"]',
    );
    const before = last.current;
    last.current = element?.offsetWidth
      ? { left: element.offsetLeft, width: element.offsetWidth }
      : null;
    if (!element || !before || !last.current || before.left === last.current.left) return;
    const { left, width } = last.current;
    play(
      element,
      [
        {
          transformOrigin: "0 0",
          transform: `translateX(${before.left - left}px) scaleX(${before.width / width})`,
        },
        { transformOrigin: "0 0", transform: "none" },
      ],
      { duration: T.move, pseudoElement },
    );
  }, [chosen, pseudoElement]);
  return box;
}
