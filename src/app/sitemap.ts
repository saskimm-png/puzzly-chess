import type { MetadataRoute } from "next";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { getSiteUrl } from "@/lib/http/site-url";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const rawBaseUrl = getSiteUrl().replace(/\/+$/, "");
  const baseUrl = rawBaseUrl || "https://puzzly-chess.onrender.com";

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

  try {
    ensureSeeded();
    const db = getDb();

    const lessons = db
      .prepare("SELECT slug, created_at FROM lessons")
      .all() as Array<{ slug: string; created_at: string }>;

    for (const l of lessons) {
      if (!l.slug) continue;
      entries.push({
        url: `${baseUrl}/learn/${l.slug}`,
        lastModified: l.created_at ? new Date(l.created_at) : new Date(),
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
      if (!a.slug) continue;
      entries.push({
        url: `${baseUrl}/guides/${a.slug}`,
        lastModified: a.updated_at ? new Date(a.updated_at) : new Date(),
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
  } catch {
    // Veritabanı erişim veya sorgu hatasında en azından statik rotaları döndür
  }

  return entries;
}
