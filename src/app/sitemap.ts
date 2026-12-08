import type { MetadataRoute } from "next";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { getSiteUrl } from "@/lib/http/site-url";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  ensureSeeded();
  const baseUrl = getSiteUrl();
  const db = getDb();

  const staticRoutes = [
    "",
    "/play/computer",
    "/play/online",
    "/puzzles",
    "/learn",
    "/tournaments",
    "/leaderboards",
    "/guides",
  ];

  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" || route === "/tournaments" ? "daily" : "weekly",
    priority: route === "" ? 1.0 : 0.85,
    alternates: {
      languages: {
        tr: `${baseUrl}${route}`,
        en: `${baseUrl}${route}?lang=en`,
      },
    },
  }));

  const lessons = db.prepare("SELECT slug, created_at FROM lessons").all() as Array<{
    slug: string;
    created_at: string;
  }>;
  for (const l of lessons) {
    entries.push({
      url: `${baseUrl}/learn/${l.slug}`,
      lastModified: new Date(l.created_at),
      changeFrequency: "monthly",
      priority: 0.75,
      alternates: {
        languages: {
          tr: `${baseUrl}/learn/${l.slug}`,
          en: `${baseUrl}/learn/${l.slug}?lang=en`,
        },
      },
    });
  }

  const articles = db
    .prepare("SELECT slug, updated_at FROM articles WHERE published = 1")
    .all() as Array<{ slug: string; updated_at: string }>;
  for (const a of articles) {
    entries.push({
      url: `${baseUrl}/guides/${a.slug}`,
      lastModified: new Date(a.updated_at),
      changeFrequency: "monthly",
      priority: 0.8,
      alternates: {
        languages: {
          tr: `${baseUrl}/guides/${a.slug}`,
          en: `${baseUrl}/guides/${a.slug}?lang=en`,
        },
      },
    });
  }

  return entries;
}
