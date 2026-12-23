import type { ReactNode } from "react";
import { Reveals } from "@/components/motion";

/** Mounted anew for every page, so each one makes an entrance. */
export default function Template({ children }: { children: ReactNode }) {
  return (
    <div className="animate-page">
      {children}
      <Reveals />
    </div>
  );
}
