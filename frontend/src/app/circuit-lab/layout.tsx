import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Circuit Lab",
  description: "Build 1 to 8 qubit circuits across 12 verified gates and simulate on Qiskit Aer with optional noise.",
  alternates: { canonical: "/circuit-lab" },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
