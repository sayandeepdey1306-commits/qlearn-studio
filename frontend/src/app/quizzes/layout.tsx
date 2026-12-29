import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Quizzes & Challenges",
  description: "Backend-graded multiple-choice quizzes and statevector-verified circuit challenges.",
  alternates: { canonical: "/quizzes" },
};

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
