import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { AppProvider } from "@/components/providers/AppProvider";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getRequestLocale } from "@/lib/http/api-helpers";
import { getSiteUrl } from "@/lib/http/site-url";

const siteUrl = getSiteUrl();

export const viewport: Viewport = {
  themeColor: "#050814",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "PUZZLY CHESS — Play Smarter. Think Deeper.",
    template: "%s | PUZZLY CHESS",
  },
  description:
    "Play online chess against real players or Stockfish 17, host private PIN rooms with friends, solve tactical puzzles, learn in the interactive Chess Academy, and review every match with AI analysis.",
  alternates: {
    canonical: "/",
    languages: {
      tr: "/",
      en: "/?lang=en",
    },
  },
  openGraph: {
    type: "website",
    siteName: "PUZZLY CHESS",
    title: "PUZZLY CHESS — Play Smarter. Think Deeper.",
    description:
      "International online chess platform with Stockfish 17, real-time multiplayer, private PIN rooms, AI post-game reviews, academy lessons, and daily tournaments.",
  },
  verification: process.env.NEXT_PUBLIC_GSC_VERIFICATION
    ? { google: <meta name="google-site-verification" content="A59z9YfrTguusfGtteCBE3irhSSk3FXlVwakwwWB_sc" /> }
    : undefined,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, user] = await Promise.all([getRequestLocale(), getCurrentUser()]);
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();

  return (
    <html lang={locale} className="dark">
      <body className="min-h-screen bg-navy-950 bg-chess-grid text-slate-100 antialiased">
        <AppProvider initialLocale={locale} initialUser={user}>
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
        </AppProvider>

        {gaId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`}
              strategy="afterInteractive"
            />
            <Script id="puzzly-ga4" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', '${gaId}', { anonymize_ip: true });
              `}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}
