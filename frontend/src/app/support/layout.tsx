import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Support",
  description: "Send technical, curriculum, or account support inquiries directly to QLearn AI administrators.",
  alternates: { canonical: "/support" },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
