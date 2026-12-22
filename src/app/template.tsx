import type { ReactNode } from "react";

/** Mounted anew for every page, so each one fades in. Opacity only: nothing on the page moves. */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="animate-fade">{children}</div>;
}
