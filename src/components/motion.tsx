"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { between, play, still, T } from "@/lib/motion";

/** Calls back when `value` is another one than before, not when it first appears. */
function useChange<V>(value: V, onChange: (element: HTMLElement, before: V) => void) {
  const ref = useRef<HTMLSpanElement>(null);
  const last = useRef(value);
  useLayoutEffect(() => {
    const before = last.current;
    last.current = value;
    if (ref.current && before !== value) onChange(ref.current, before);
  });
  return ref;
}

/** A score that turns over like the figures of a scoreboard when it changes. */
export function Roll({ value }: { value: string | number }) {
  const ref = useChange(value, (element, before) => {
    const from = Number(value) < Number(before) ? "-90%" : "90%";
    play(
      element,
      [
        { transform: `translateY(${from})`, opacity: 0, color: "var(--gold-ink)" },
        { transform: "none", opacity: 1, color: "var(--gold-ink)", offset: 0.4 },
        {},
      ],
      { duration: 1100 },
    );
  });
  return (
    <span ref={ref} className="inline-block">
      {value}
    </span>
  );
}

/** A team that takes its place in a match, a moment after the line has reached it. */
export function Arrive({
  id,
  className,
  children,
}: {
  id: string | null;
  className: string;
  children: ReactNode;
}) {
  const ref = useChange(id, (element) => {
    if (id === null) return;
    play(
      element,
      [
        { transform: "translateX(-28px)", opacity: 0 },
        { transform: "none", opacity: 1 },
      ],
      { duration: T.show, delay: 620, fill: "backwards" },
    );
  });
  return (
    <span ref={ref} className={className}>
      {children}
    </span>
  );
}

/** A whole number that counts up when it appears, and on from there when it changes. */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  useLayoutEffect(() => {
    const text = ref.current?.firstChild;
    const from = shown.current;
    if (!text || from === value || still()) return;
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const at = Math.min(1, Math.max(0, (now - start) / 900));
      shown.current = between(from, value, at);
      text.nodeValue = String(shown.current);
      if (at < 1) frame = requestAnimationFrame(step);
    };
    step(start);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span ref={ref}>{value}</span>;
}

/**
 * Brings in every `.reveal` of the page when it is scrolled to, one after another. Until that
 * moment they are simply there, so print, search engines and pictures of a whole page miss nothing.
 */
export function Reveals() {
  useEffect(() => {
    if (still()) return;
    let first = true;
    const seen = new IntersectionObserver((entries) => {
      const arrived = entries.filter((e) => e.isIntersecting);
      arrived.forEach(({ target }, i) => {
        seen.unobserve(target);
        // On screen before the page was ready: hiding it now would be a flicker.
        if (first) return;
        play(
          target,
          [
            { opacity: 0, transform: "translateY(56px) scale(0.97)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: T.show, delay: 60 + i * 90, fill: "backwards" },
        );
      });
      first = false;
    });
    document.querySelectorAll(".reveal").forEach((element) => seen.observe(element));
    return () => seen.disconnect();
  }, []);
  return null;
}
