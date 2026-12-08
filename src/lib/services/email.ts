import type { Locale } from "@/lib/i18n/types";

export interface DevMailItem {
  id: string;
  to: string;
  subject: string;
  text: string;
  actionUrl?: string;
  createdAt: string;
}

const globalForMail = globalThis as unknown as { __puzzlyDevMailbox?: DevMailItem[] };
const devMailbox = (globalForMail.__puzzlyDevMailbox ??= []);

export function getDevMailbox(email?: string): DevMailItem[] {
  if (process.env.NODE_ENV === "production") return [];
  if (!email) return devMailbox.slice(-20).reverse();
  return devMailbox
    .filter((m) => m.to.toLowerCase() === email.toLowerCase())
    .slice(-10)
    .reverse();
}

export async function sendTransactionalEmail(params: {
  to: string;
  locale: Locale;
  type: "verify" | "reset";
  token: string;
}): Promise<{ delivered: boolean; provider: string; previewUrl?: string }> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const path =
    params.type === "verify"
      ? `/verify-email?token=${encodeURIComponent(params.token)}`
      : `/reset-password?token=${encodeURIComponent(params.token)}`;
  const actionUrl = `${baseUrl}${path}`;

  const subject =
    params.type === "verify"
      ? params.locale === "tr"
        ? "PUZZLY CHESS — E-posta Adresinizi Doğrulayın"
        : "PUZZLY CHESS — Verify Your Email Address"
      : params.locale === "tr"
        ? "PUZZLY CHESS — Şifre Sıfırlama Talebi"
        : "PUZZLY CHESS — Password Reset Request";

  const text =
    params.type === "verify"
      ? params.locale === "tr"
        ? `Merhaba! PUZZLY CHESS hesabınızı doğrulamak için şu bağlantıya tıklayın: ${actionUrl}`
        : `Welcome to PUZZLY CHESS! Verify your email using this link: ${actionUrl}`
      : params.locale === "tr"
        ? `Şifrenizi sıfırlamak için bu bağlantıyı kullanın (1 saat geçerli): ${actionUrl}`
        : `Use this link to reset your password (valid for 1 hour): ${actionUrl}`;

  // Option 1: Resend API if configured
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || "Puzzly Chess <noreply@puzzlychess.com>",
          to: [params.to],
          subject,
          text,
        }),
      });
      if (res.ok) {
        return { delivered: true, provider: "resend" };
      }
    } catch {
      // fall through to dev mailbox
    }
  }

  // Local/Dev preview mailbox (never active in production)
  if (process.env.NODE_ENV !== "production") {
    devMailbox.push({
      id: `mail_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      to: params.to,
      subject,
      text,
      actionUrl,
      createdAt: new Date().toISOString(),
    });
    if (devMailbox.length > 100) devMailbox.shift();
    return { delivered: true, provider: "dev-mailbox", previewUrl: actionUrl };
  }

  return { delivered: false, provider: "unconfigured" };
}
