import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin/", "/dashboard", "/instructor", "/auth", "/api/", "/forgot-password", "/reset-password"],
      },
    ],
    sitemap: "https://qlearn-ai-web.vercel.app/sitemap.xml",
  };
}
