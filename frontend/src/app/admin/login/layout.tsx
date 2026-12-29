import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Administrator Login",
  description: "Dedicated administrator authentication with server-enforced RBAC and TOTP MFA.",
  alternates: { canonical: "/admin/login" },
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
