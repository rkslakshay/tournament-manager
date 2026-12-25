import type { Metadata } from "next";
import { Dashboard } from "@/components/dashboard";

/** Made for each request, so that its scripts can carry a nonce (src/middleware.ts). */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "The tournaments you manage on this device.",
  robots: { index: false },
};

export default function DashboardPage() {
  return <Dashboard />;
}
