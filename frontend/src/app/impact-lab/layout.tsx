import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Impact QAOA Lab",
  description: "Apply QAOA optimization to real-world routing, microgrid, and scheduling graphs.",
  alternates: { canonical: "/impact-lab" },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
