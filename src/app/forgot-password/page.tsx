"use client";

import React, { useState } from "react";
import { Mail } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";

export default function ForgotPasswordPage() {
  const { locale, t, pushToast } = useApp();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast(d.error || t.common.error, "error");
      return;
    }
    setSent(true);
    setPreviewUrl(d.emailDelivery?.previewUrl ?? null);
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="panel-surface rounded-3xl p-7">
        <div className="flex items-center gap-2.5">
          <Mail size={20} className="text-accent-300" />
          <h1 className="font-display text-2xl font-bold text-white">{t.auth.resetTitle}</h1>
        </div>
        {sent ? (
          <div className="mt-5 space-y-3 text-xs text-slate-300">
            <p>
              {locale === "tr"
                ? "E-posta kayıtlıysa şifre sıfırlama bağlantısı gönderildi."
                : "If that email exists, a password reset link has been sent."}
            </p>
            {previewUrl && (
              <a href={previewUrl} className="block break-all rounded-lg bg-navy-950 p-2 font-mono text-accent-300 underline">
                {previewUrl}
              </a>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.auth.email}
              className="w-full rounded-xl border border-white/10 bg-navy-950 px-3.5 py-2.5 text-sm text-white"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-accent-600 py-3 text-sm font-bold text-white shadow-glow"
            >
              {t.auth.sendReset}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
