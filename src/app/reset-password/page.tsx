"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";

function ResetInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const token = sp.get("token") || "";
  const { t, pushToast } = useApp();
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast(d.error || t.common.error, "error");
      return;
    }
    pushToast(t.common.success, "success");
    router.push("/login");
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="panel-surface rounded-3xl p-7">
        <div className="flex items-center gap-2.5">
          <KeyRound size={20} className="text-accent-300" />
          <h1 className="font-display text-2xl font-bold text-white">{t.auth.resetTitle}</h1>
        </div>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t.auth.newPassword}
            className="w-full rounded-xl border border-white/10 bg-navy-950 px-3.5 py-2.5 text-sm text-white"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-accent-600 py-3 text-sm font-bold text-white shadow-glow"
          >
            {t.auth.updatePassword}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-slate-400">Loading...</div>}>
      <ResetInner />
    </Suspense>
  );
}
