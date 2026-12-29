import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Faculty Console",
  description: "Verified educator analytics, misconception heatmaps, and cohort progress overview.",
  alternates: { canonical: "/instructor" },
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
