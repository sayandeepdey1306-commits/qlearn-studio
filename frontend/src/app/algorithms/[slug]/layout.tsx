import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Algorithm Workbench",
  description: "Mathematical intuition, circuit diagram, live Aer execution, and verification for a quantum algorithm.",
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
