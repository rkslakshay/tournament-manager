import { useSyncExternalStore } from "react";

const neverChanges = () => () => {};

/** False on the server and while React takes over the page it sent; true from then on. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );
}
