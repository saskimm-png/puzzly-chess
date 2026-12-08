"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Settings, Trash2 } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { AVATAR_OPTIONS, AvatarBadge } from "@/components/chess/AvatarBadge";
import { BOARD_THEMES } from "@/components/chess/ChessBoard";

export default function SettingsPage() {
  const router = useRouter();
  const { locale, setLocale, t, user, refreshAuth, pushToast } = useApp();
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [country, setCountry] = useState("TR");
  const [avatarUrl, setAvatarUrl] = useState("knight-violet");
  const [isPublic, setIsPublic] = useState(true);
  const [boardTheme, setBoardTheme] = useState("midnight");
  const [pieceSet, setPieceSet] = useState("classic");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [premoveEnabled, setPremoveEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");

  useEffect(() => {
    if (!user) return;
    fetch("/api/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.profile) {
          setDisplayName(d.profile.display_name || "");
          setBio(d.profile.bio || "");
          setCountry(d.profile.country || "TR");
          setAvatarUrl(d.profile.avatar_url || "knight-violet");
          setIsPublic(Number(d.profile.is_public) === 1);
          setBoardTheme(d.profile.board_theme || "midnight");
          setPieceSet(d.profile.piece_set || "classic");
          setSoundEnabled(Number(d.profile.sound_enabled) === 1);
          setPremoveEnabled(Number(d.profile.premove_enabled) === 1);
        }
      });
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          bio,
          country,
          avatarUrl,
          isPublic,
          boardTheme,
          pieceSet,
          soundEnabled,
          premoveEnabled,
          preferredLanguage: locale,
        }),
      });
      if (res.ok) {
        await refreshAuth();
        pushToast(t.common.success, "success");
      } else {
        const d = await res.json().catch(() => null);
        pushToast(d?.error || t.common.error, "error");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/profile", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: deletePassword }),
    });
    const d = await res.json().catch(() => null);
    if (!res.ok) {
      pushToast(d?.error || t.common.error, "error");
      return;
    }
    await refreshAuth();
    pushToast(
      locale === "tr" ? "Hesabınız kalıcı olarak silindi." : "Account deleted.",
      "info"
    );
    router.push("/");
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center text-sm text-slate-400">
        {t.auth.authRequiredDesc}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="panel-surface rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3 border-b border-white/10 pb-4">
          <Settings size={22} className="text-accent-300" />
          <h1 className="font-display text-2xl font-bold text-white">{t.nav.settings}</h1>
        </div>

        <form onSubmit={handleSave} className="mt-6 space-y-5">
          {/* Avatar picker */}
          <div>
            <label className="text-xs font-semibold text-slate-300">Avatar</label>
            <div className="mt-2 flex flex-wrap gap-3">
              {AVATAR_OPTIONS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAvatarUrl(a.id)}
                  className={`rounded-2xl p-1 ring-2 transition ${
                    avatarUrl === a.id ? "ring-accent-400" : "ring-transparent opacity-70 hover:opacity-100"
                  }`}
                >
                  <AvatarBadge avatarId={a.id} username={user.username} />
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-300">{t.auth.displayName}</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300">
                {locale === "tr" ? "Ülke Kodu" : "Country Code"}
              </label>
              <input
                type="text"
                maxLength={4}
                value={country}
                onChange={(e) => setCountry(e.target.value.toUpperCase())}
                className="mt-1 w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300">Bio</label>
            <textarea
              rows={2}
              maxLength={240}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-navy-950 p-3 text-sm text-white"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="text-xs font-semibold text-slate-300">{t.play.boardTheme}</label>
              <select
                value={boardTheme}
                onChange={(e) => setBoardTheme(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2 text-xs text-white"
              >
                {Object.entries(BOARD_THEMES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300">{t.play.pieceSet}</label>
              <select
                value={pieceSet}
                onChange={(e) => setPieceSet(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2 text-xs text-white"
              >
                <option value="classic">Classic</option>
                <option value="neo">Neo Violet</option>
                <option value="royal">Royal Gold</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300">
                {locale === "tr" ? "Dil / Language" : "Language"}
              </label>
              <select
                value={locale}
                onChange={(e) => void setLocale(e.target.value as "tr" | "en")}
                className="mt-1 w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2 text-xs text-white"
              >
                <option value="tr">Türkçe</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5 rounded-2xl border border-white/10 bg-navy-950/60 p-4 text-xs">
            <label className="flex items-center justify-between">
              <span className="text-slate-200">
                {locale === "tr" ? "Herkese Açık Profil" : "Public Profile Visibility"}
              </span>
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="h-4 w-4 accent-accent-500"
              />
            </label>
            <label className="flex items-center justify-between">
              <span className="text-slate-200">{t.play.sound}</span>
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
                className="h-4 w-4 accent-accent-500"
              />
            </label>
            <label className="flex items-center justify-between">
              <span className="text-slate-200">Premove</span>
              <input
                type="checkbox"
                checked={premoveEnabled}
                onChange={(e) => setPremoveEnabled(e.target.checked)}
                className="h-4 w-4 accent-accent-500"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 rounded-xl bg-accent-600 px-6 py-3 text-sm font-bold text-white shadow-glow"
          >
            <Save size={16} /> {t.common.save}
          </button>
        </form>

        {/* Danger Zone: Account Deletion */}
        {user.role !== "admin" && (
          <div className="mt-10 border-t border-rose-500/20 pt-6">
            <h2 className="text-sm font-bold text-rose-300">
              {locale === "tr" ? "Hesabı Sil" : "Delete Account"}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {locale === "tr"
                ? "Kişisel profil bilgileriniz, bildirimleriniz ve oturumlarınız kalıcı olarak silinir."
                : "Permanently deletes your profile, ratings, notifications, and private account data."}
            </p>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="mt-3 flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
            >
              <Trash2 size={14} /> {locale === "tr" ? "Hesabımı Kalıcı Sil" : "Delete My Account"}
            </button>
          </div>
        )}
      </div>

      {deleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleDeleteAccount}
            className="panel-surface w-full max-w-md rounded-2xl p-6"
          >
            <h3 className="font-display text-lg font-bold text-rose-300">
              {locale === "tr" ? "Hesap Silme Onayı" : "Confirm Account Deletion"}
            </h3>
            <p className="mt-1 text-xs text-slate-300">
              {locale === "tr"
                ? "Devam etmek için mevcut şifrenizi girin."
                : "Enter your password to permanently delete your account."}
            </p>
            <input
              type="password"
              required
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder={t.auth.password}
              className="mt-4 w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2.5 text-sm text-white"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs text-slate-300"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white"
              >
                {t.common.delete}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
