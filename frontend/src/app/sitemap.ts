import type { MetadataRoute } from "next";

const BASE = "https://qlearn-ai-web.vercel.app";

const LAST_MODIFIED = new Date("2026-12-29T00:00:00.000Z");

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/overview",
    "/learn",
    "/learn/classical-bits-vs-qubits",
    "/learn/quantum-state-notation",
    "/learn/superposition",
    "/learn/measurement",
    "/learn/probability-amplitudes",
    "/learn/quantum-gates",
    "/learn/quantum-circuits",
    "/learn/quantum-entanglement",
    "/learn/quantum-interference",
    "/learn/multi-qubit-systems",
    "/learn/quantum-algorithms",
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
  return routes.map((route) => ({
    url: `${BASE}${route}`,
    lastModified: LAST_MODIFIED,
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : route === "/circuit-lab" || route === "/learn" ? 0.9 : 0.7,
  }));
}
