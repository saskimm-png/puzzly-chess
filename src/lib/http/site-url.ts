export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");
  const renderUrl = process.env.RENDER_EXTERNAL_URL?.trim();
  if (renderUrl) return renderUrl.replace(/\/$/, "");
  const koyebDomain = process.env.KOYEB_PUBLIC_DOMAIN?.trim();
  if (koyebDomain) return `https://${koyebDomain.replace(/^https?:\/\//, "")}`;
  return "http://localhost:3000";
}
