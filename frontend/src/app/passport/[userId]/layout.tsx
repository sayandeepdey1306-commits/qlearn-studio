import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Quantum Skill Passport",
  description: "Proof-of-work learning record with HMAC-SHA256 integrity verification.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
