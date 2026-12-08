"use client";

import Link from "next/link";
import { useApp } from "@/components/providers/AppProvider";
import { ProfileView } from "@/components/profile/ProfileView";

export default function MyProfilePage() {
  const { user, t } = useApp();
  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <div className="panel-surface rounded-3xl p-8">
          <h1 className="font-display text-xl font-bold text-white">{t.auth.authRequiredTitle}</h1>
          <p className="mt-2 text-xs text-slate-400">{t.auth.authRequiredDesc}</p>
          <Link
            href="/login"
            className="mt-5 inline-block rounded-xl bg-accent-600 px-5 py-2.5 text-xs font-bold text-white"
          >
            {t.nav.login}
          </Link>
        </div>
      </div>
    );
  }
  return <ProfileView username={user.username} />;
}
