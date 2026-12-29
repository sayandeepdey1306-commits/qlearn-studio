import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Live Telemetry",
  description: "Database-backed platform usage telemetry, learning metrics, and social enterprise overview.",
  alternates: { canonical: "/impact" },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
