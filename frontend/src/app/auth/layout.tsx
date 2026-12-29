import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign In or Register",
  description: "Create a QLearn AI account or sign in to save circuits, progress, and verified quiz scores.",
  alternates: { canonical: "/auth" },
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
