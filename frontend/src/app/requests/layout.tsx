import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Submit a Request",
  description: "Submit faculty verification, institutional pilot, or platform requests for admin review.",
  alternates: { canonical: "/requests" },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
