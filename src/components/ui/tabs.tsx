"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useSlide } from "@/components/use-slide";

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}

interface Props {
  label: string;
  tabs: TabItem[];
  active: string;
  onChange: (id: string) => void;
}

/** WAI-ARIA tabs: arrow keys, Home and End move between tabs; only the active tab is in the tab order. */
export function Tabs({ label, tabs, active, onChange }: Props) {
  const baseId = useId();
  const root = useRef<HTMLDivElement>(null);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.id === active),
  );
  const bar = useSlide<HTMLDivElement>(activeIndex);
  /** The panel comes from the side its tab is on. */
  const [shown, setShown] = useState({ index: activeIndex, enter: "animate-rise" });
  if (shown.index !== activeIndex)
    setShown({
      index: activeIndex,
      enter: activeIndex > shown.index ? "animate-forward" : "animate-back",
    });

  function onKeyDown(event: KeyboardEvent) {
    const last = tabs.length - 1;
    const next =
      event.key === "ArrowRight"
        ? activeIndex === last
          ? 0
          : activeIndex + 1
        : event.key === "ArrowLeft"
          ? activeIndex === 0
            ? last
            : activeIndex - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    onChange((tabs[next] as TabItem).id);
    refs.current[next]?.focus();
  }

  return (
    <div ref={root} className="scroll-mt-2">
      <div
        ref={bar}
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex gap-1 overflow-x-auto border-b border-line max-sm:sticky max-sm:top-0 max-sm:bg-canvas max-sm:z-10 max-sm:-mx-4 max-sm:px-4"
      >
        {tabs.map((tab, i) => {
          const selected = i === activeIndex;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              id={`${baseId}-tab-${tab.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => {
                onChange(tab.id);
                // The bar sticks on phones: start the next section at its top, not halfway down.
                if ((root.current?.getBoundingClientRect().top ?? 0) < 0)
                  root.current?.scrollIntoView();
              }}
              className={`underlined min-h-12 shrink-0 px-4 text-sm font-semibold transition-colors ${selected ? "text-fg" : "text-muted hover:text-fg"}`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {tabs.map((tab, i) => (
        <div
          key={tab.id}
          id={`${baseId}-panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={i !== activeIndex}
          tabIndex={0}
          // Clipped, so that sliding in never makes the page wider.
          className="-mx-4 overflow-x-clip px-4 pt-5"
        >
          {i === activeIndex && <div className={shown.enter}>{tab.content}</div>}
        </div>
      ))}
    </div>
  );
}
