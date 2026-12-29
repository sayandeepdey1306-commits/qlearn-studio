import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Learning Modules",
  description: "Eleven structured quantum computing modules with mathematical rigor and concept checks.",
  alternates: { canonical: "/learn" },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
