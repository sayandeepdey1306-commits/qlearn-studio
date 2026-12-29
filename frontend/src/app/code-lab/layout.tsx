import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Code Lab",
  description: "Safe AST-validated Qiskit-style Python editor linked directly to Qiskit Aer simulation.",
  alternates: { canonical: "/code-lab" },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
