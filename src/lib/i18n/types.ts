export type Locale = "tr" | "en";

export const DEFAULT_LOCALE: Locale = "tr";

export function normalizeLocale(val?: string | null): Locale {
  if (val === "en" || val === "tr") return val;
  return DEFAULT_LOCALE;
}

export function getIstanbulDateString(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function formatTimezoneDateTime(
  iso: string | Date,
  locale: Locale,
  timeZone = "Europe/Istanbul"
): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}
