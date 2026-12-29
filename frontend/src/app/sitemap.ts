import type { MetadataRoute } from "next";

const BASE = "https://qlearn-ai-web.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/learn",
    "/materials",
    "/animations",
    "/circuit-lab",
    "/code-lab",
    "/algorithms",
    "/algorithms/deutsch-jozsa",
    "/algorithms/grover-search",
    "/algorithms/quantum-teleportation",
    "/algorithms/qaoa",
    "/algorithms/vqe",
    "/algorithms/bernstein-vazirani",
    "/impact-lab",
    "/impact",
    "/quizzes",
    "/mentor",
    "/support",
    "/requests",
    "/privacy",
    "/terms",
  ];
  const now = new Date();
  return routes.map((route) => ({
    url: `${BASE}${route}`,
    lastModified: now,
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : route === "/circuit-lab" || route === "/learn" ? 0.9 : 0.7,
  }));
}
