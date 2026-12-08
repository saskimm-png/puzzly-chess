"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";

function VerifyEmailInner() {
  const sp = useSearchParams();
  const token = sp.get("token") || "";
  const { locale, t, refreshAuth } = useApp();
  const [status, setStatus] = useState<"loading" | "ok" | "err">("loading");

  useEffect(() => {
    if (!token) {
      setStatus("err");
      return;
    }
    fetch("/api/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((r) => {
        if (r.ok) {
          setStatus("ok");
          void refreshAuth();
        } else {
          setStatus("err");
        }
      })
      .catch(() => setStatus("err"));
  }, [refreshAuth, token]);

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="panel-surface rounded-3xl p-8 text-center">
        {status === "loading" ? (
          <p className="text-sm text-slate-300">{t.common.loading}</p>
        ) : status === "ok" ? (
          <>
            <CheckCircle2 size={36} className="mx-auto text-emerald-400" />
            <h1 className="mt-3 font-display text-xl font-bold text-white">{t.auth.verifyTitle}</h1>
            <p className="mt-1 text-xs text-slate-300">
              {locale === "tr" ? "E-posta adresiniz başarıyla doğrulandı." : "Your email is verified."}
            </p>
            <Link
              href="/profile"
              className="mt-5 inline-block rounded-xl bg-accent-600 px-5 py-2.5 text-xs font-bold text-white"
            >
              {t.nav.profile}
            </Link>
          </>
        ) : (
          <>
            <XCircle size={36} className="mx-auto text-rose-400" />
            <h1 className="mt-3 font-display text-xl font-bold text-white">{t.auth.verifyTitle}</h1>
            <p className="mt-1 text-xs text-slate-400">
              {locale === "tr"
                ? "Doğrulama bağlantısı geçersiz veya süresi dolmuş."
                : "Verification token is invalid or expired."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-slate-400">Loading...</div>}>
      <VerifyEmailInner />
    </Suspense>
  );
}
