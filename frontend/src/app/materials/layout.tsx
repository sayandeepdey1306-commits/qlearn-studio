import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Study Notes",
  description: "Thirty-nine structured HTML study notes mapped to lessons, algorithms, and lab exercises.",
  alternates: { canonical: "/materials" },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
