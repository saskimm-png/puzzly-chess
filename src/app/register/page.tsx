"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, UserPlus } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";

export default function RegisterPage() {
  const router = useRouter();
  const { locale, t, refreshAuth, pushToast } = useApp();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [verifyPreviewUrl, setVerifyPreviewUrl] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          username,
          displayName: displayName || username,
          password,
          preferredLanguage: locale,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || t.common.error, "error");
        return;
      }
      await refreshAuth();
      pushToast(t.auth.verifyNeeded, "success");
      if (data.emailDelivery?.previewUrl) {
        setVerifyPreviewUrl(data.emailDelivery.previewUrl);
      } else {
        router.push("/profile");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="panel-surface rounded-3xl p-7">
        <div className="flex items-center gap-2.5">
          <UserPlus size={20} className="text-accent-300" />
          <h1 className="font-display text-2xl font-bold text-white">{t.auth.registerTitle}</h1>
        </div>
        <p className="mt-1 text-xs text-slate-400">{t.auth.registerSubtitle}</p>

        {verifyPreviewUrl ? (
          <div className="mt-6 space-y-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs">
            <div className="flex items-center gap-2 font-bold text-emerald-300">
              <CheckCircle2 size={16} /> {t.auth.verifyNeeded}
            </div>
            <p className="text-slate-300">
              {locale === "tr"
                ? "Geliştirme ortamı doğrulama bağlantısı (SMTP yapılandırılmadığında):"
                : "Development verification link (when SMTP/Resend is unconfigured):"}
            </p>
            <a
              href={verifyPreviewUrl}
              className="block break-all rounded-lg bg-navy-950 p-2 font-mono text-[11px] text-accent-300 underline"
            >
              {verifyPreviewUrl}
            </a>
            <button
              type="button"
              onClick={() => router.push("/profile")}
              className="w-full rounded-xl bg-accent-600 py-2.5 font-bold text-white"
            >
              {t.nav.profile} →
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-300">{t.auth.email}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                data-testid="reg-email"
                className="mt-1 w-full rounded-xl border border-white/10 bg-navy-950 px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300">{t.auth.username}</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={24}
                pattern="[a-zA-Z0-9_]+"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                data-testid="reg-username"
                className="mt-1 w-full rounded-xl border border-white/10 bg-navy-950 px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300">{t.auth.displayName}</label>
              <input
                type="text"
                maxLength={40}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-navy-950 px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300">{t.auth.password}</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                data-testid="reg-password"
                className="mt-1 w-full rounded-xl border border-white/10 bg-navy-950 px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              data-testid="reg-submit"
              className="w-full rounded-xl bg-accent-600 py-3 text-sm font-bold text-white shadow-glow transition hover:bg-accent-500 disabled:opacity-60"
            >
              {loading ? t.common.loading : t.auth.registerBtn}
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-slate-400">
          {t.auth.hasAccount}{" "}
          <Link href="/login" className="font-semibold text-accent-300 hover:underline">
            {t.nav.login}
          </Link>
        </p>
      </div>
    </div>
  );
}
