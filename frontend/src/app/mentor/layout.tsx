import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "QT Quantum Tutor",
  description: "Grounded multi-language quantum computing tutor connected to live simulation results.",
  alternates: { canonical: "/mentor" },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
