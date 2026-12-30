import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Overview",
  description:
    "Explore the QLearn AI Cryo-Sim workspace featuring 3D WebGL Bloch spheres, interactive quantum diagrams, live Aer simulation, algorithms, and QT mentoring.",
  alternates: { canonical: "/overview" },
};

export default function OverviewLayout({ children }: { children: React.ReactNode }) {
  return children;
}
