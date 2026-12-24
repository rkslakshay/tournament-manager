import type { Metadata } from "next";
import { Dashboard } from "@/components/dashboard";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "The tournaments you manage on this device.",
  robots: { index: false },
};

export default function DashboardPage() {
  return <Dashboard />;
}
