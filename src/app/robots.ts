import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/http/site-url";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/play/computer",
          "/play/online",
          "/puzzles",
          "/learn",
          "/tournaments",
          "/leaderboards",
          "/guides",
        ],
        disallow: [
          "/api/",
          "/admin",
          "/settings",
          "/profile",
          "/history",
          "/play/friend",
          "/game/",
          "/analysis/",
          "/verify-email",
          "/reset-password",
          "/forgot-password",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
