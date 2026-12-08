"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LogIn } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/profile";
  const { t, refreshAuth, pushToast } = useApp();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || t.common.error, "error");
        return;
      }
      await refreshAuth();
      pushToast(t.common.success, "success");
      router.push(nextPath);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="panel-surface rounded-3xl p-7">
        <div className="flex items-center gap-2.5">
          <LogIn size={20} className="text-accent-300" />
          <h1 className="font-display text-2xl font-bold text-white">{t.auth.loginTitle}</h1>
        </div>
        <p className="mt-1 text-xs text-slate-400">{t.auth.loginSubtitle}</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-300">
              {t.auth.email} / {t.auth.username}
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              data-testid="login-identifier"
              className="mt-1 w-full rounded-xl border border-white/10 bg-navy-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">{t.auth.password}</label>
              <Link href="/forgot-password" className="text-xs text-accent-300 hover:underline">
                {t.auth.forgotPassword}
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              data-testid="login-password"
              className="mt-1 w-full rounded-xl border border-white/10 bg-navy-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            data-testid="login-submit"
            className="w-full rounded-xl bg-accent-600 py-3 text-sm font-bold text-white shadow-glow transition hover:bg-accent-500 disabled:opacity-60"
          >
            {loading ? t.common.loading : t.auth.loginBtn}
          </button>
        </form>

        <div className="mt-4">
          <button
            type="button"
            onClick={async () => {
              const res = await fetch("/api/auth/google", { redirect: "manual" });
              if (res.status === 501) {
                pushToast(t.auth.googleNotConfigured, "info");
              } else {
                window.location.href = "/api/auth/google";
              }
            }}
            className="w-full rounded-xl border border-white/15 bg-navy-850 py-2.5 text-xs font-semibold text-slate-200 hover:border-white/30"
          >
            {t.auth.googleBtn}
          </button>
        </div>

        <p className="mt-5 text-center text-xs text-slate-400">
          {t.auth.noAccount}{" "}
          <Link href="/register" className="font-semibold text-accent-300 hover:underline">
            {t.nav.register}
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-slate-400">Loading...</div>}>
      <LoginInner />
    </Suspense>
  );
}
