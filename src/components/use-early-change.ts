import { useLayoutEffect, useRef, type ChangeEvent, type RefObject } from "react";
import { useHydrated } from "./use-hydrated";

interface ControlledField<E> {
  value?: string | number | readonly string[];
  checked?: boolean;
  onChange?: (event: ChangeEvent<E>) => void;
}

/**
 * A field can be seen and used before the scripts of the page have arrived. React leaves what was
 * typed on the screen but does not report it, and wipes it when the page is next drawn. This
 * reports it, once, at the moment React takes over. Put the returned ref on the field.
 */
export function useEarlyChange<E extends HTMLInputElement | HTMLSelectElement>({
  value,
  checked,
  onChange,
}: ControlledField<E>): RefObject<E | null> {
  const field = useRef<E>(null);
  const hydrated = useHydrated();
  useLayoutEffect(() => {
    const element = field.current;
    if (hydrated || !element) return;
    const changed =
      checked === undefined
        ? value !== undefined && element.value !== String(value)
        : (element as HTMLInputElement).checked !== checked;
    // The handlers of our fields read the element and nothing else of the event.
    if (changed) onChange?.({ target: element, currentTarget: element } as ChangeEvent<E>);
  });
  return field;
}
