import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Complete password recovery using your email-delivered single-use code.",
  alternates: { canonical: "/reset-password" },
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
