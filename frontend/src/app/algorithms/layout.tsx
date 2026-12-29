import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Algorithms Directory",
  description: "Executable Qiskit-verified quantum algorithms and structured reference guides.",
  alternates: { canonical: "/algorithms" },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
