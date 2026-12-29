import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Quantum Lesson",
  description: "Interactive quantum computing lesson with mathematical derivations and inline checks.",
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
