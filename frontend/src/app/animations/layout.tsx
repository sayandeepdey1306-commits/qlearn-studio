import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Visual Labs",
  description: "Nine interactive demonstrations of superposition, phase kickback, Bloch rotations, and entanglement.",
  alternates: { canonical: "/animations" },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
