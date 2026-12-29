import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Administrator Console",
  description: "Governance console for users, faculty verification, requests, support, announcements, and audit logs.",
  alternates: { canonical: "/admin" },
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
