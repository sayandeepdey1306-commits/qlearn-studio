import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Learner Dashboard",
  description: "Track completed modules, saved circuits, quiz scores, and Skill Passport settings.",
  alternates: { canonical: "/dashboard" },
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
