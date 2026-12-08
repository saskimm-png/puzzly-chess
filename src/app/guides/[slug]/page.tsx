import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { getRequestLocale } from "@/lib/http/api-helpers";
import { ArticleReader, type ArticleRow } from "@/components/guides/ArticleReader";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  ensureSeeded();
  const { slug } = await params;
  const locale = await getRequestLocale();
  const row = getDb()
    .prepare("SELECT * FROM articles WHERE slug = ? AND published = 1")
    .get(slug) as
    | {
        seo_title_tr: string;
        seo_title_en: string;
        seo_desc_tr: string;
        seo_desc_en: string;
      }
    | undefined;

  if (!row) return { title: "Guide Not Found" };

  const title = locale === "tr" ? row.seo_title_tr : row.seo_title_en;
  const description = locale === "tr" ? row.seo_desc_tr : row.seo_desc_en;

  return {
    title,
    description,
    alternates: {
      canonical: `/guides/${slug}`,
      languages: {
        tr: `/guides/${slug}`,
        en: `/guides/${slug}?lang=en`,
      },
    },
    openGraph: {
      title,
      description,
      type: "article",
    },
  };
}

export default async function GuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  ensureSeeded();
  const { slug } = await params;
  const row = getDb()
    .prepare("SELECT * FROM articles WHERE slug = ? AND published = 1")
    .get(slug) as unknown as ArticleRow | undefined;

  if (!row) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: row.title_en,
    description: row.excerpt_en,
    dateModified: row.updated_at,
    publisher: {
      "@type": "Organization",
      name: "PUZZLY CHESS",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ArticleReader article={row} />
    </>
  );
}
