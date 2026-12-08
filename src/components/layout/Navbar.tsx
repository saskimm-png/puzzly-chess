"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  Bell,
  BookOpen,
  Cpu,
  Globe,
  History,
  LogOut,
  Menu,
  Puzzle,
  Settings,
  ShieldCheck,
  Swords,
  Trophy,
  User,
  Users,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { AvatarBadge } from "@/components/chess/AvatarBadge";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, setLocale, t, user, unreadNotifications, refreshAuth, pushToast } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<
    Array<{
      id: string;
      title_tr: string;
      title_en: string;
      body_tr: string;
      body_en: string;
      link: string | null;
      is_read: number;
    }>
  >([]);

  const navLinks = [
    { href: "/play/computer", label: t.nav.computer, icon: Cpu },
    { href: "/play/online", label: t.nav.online, icon: Swords },
    { href: "/play/friend", label: t.nav.friends, icon: Users },
    { href: "/puzzles", label: t.nav.puzzles, icon: Puzzle },
    { href: "/learn", label: t.nav.learn, icon: BookOpen },
    { href: "/tournaments", label: t.nav.tournaments, icon: Trophy },
    { href: "/leaderboards", label: t.nav.leaderboards, icon: Award },
    { href: "/guides", label: t.nav.guides, icon: Globe },
  ];

  const handleOpenNotifs = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    setUserMenuOpen(false);
    if (next && user) {
      try {
        const res = await fetch("/api/notifications");
        if (res.ok) {
          const data = await res.json();
          setNotifications(data.notifications ?? []);
        }
        await fetch("/api/notifications", { method: "PATCH" });
        await refreshAuth();
      } catch {
        // ignore
      }
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    await refreshAuth();
    pushToast(locale === "tr" ? "Çıkış yapıldı." : "Signed out.", "info");
    router.push("/");
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-navy-950/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
          {/* Brand */}
          <Link
            href="/"
            className="flex items-center gap-2.5 text-white transition hover:opacity-90"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent-500 to-accent-700 shadow-glow">
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-white" aria-hidden="true">
                <path d="M19 22H5v-2h14v2M17 18H7l1.5-5.5C6.5 11.5 6 9.5 6 8c0-2.5 2-4.5 4.5-4.5h1L12 2l2 1.5h1.5C17.5 3.5 19 5 19 7c0 1.3-.7 2.4-1.7 3L17 18Z" />
              </svg>
            </span>
            <div className="flex flex-col leading-none">
              <span className="font-display text-sm font-bold tracking-wider text-white sm:text-base">
                PUZZLY CHESS
              </span>
              <span className="hidden text-[10px] font-medium tracking-wide text-accent-300 sm:block">
                {t.slogan}
              </span>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
            {navLinks.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition xl:text-sm ${
                    active
                      ? "bg-accent-600/20 text-accent-300 ring-1 ring-accent-500/40"
                      : "text-slate-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {/* Language Switcher */}
            <div
              role="group"
              aria-label="Language"
              className="flex items-center rounded-lg border border-white/10 bg-navy-850 p-0.5 text-xs font-semibold"
            >
              <button
                type="button"
                onClick={() => void setLocale("tr")}
                className={`rounded-md px-2 py-1 transition ${
                  locale === "tr"
                    ? "bg-accent-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                TR
              </button>
              <button
                type="button"
                onClick={() => void setLocale("en")}
                className={`rounded-md px-2 py-1 transition ${
                  locale === "en"
                    ? "bg-accent-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                EN
              </button>
            </div>

            {user ? (
              <>
                {/* Notifications */}
                <div className="relative">
                  <button
                    type="button"
                    aria-label="Notifications"
                    onClick={() => void handleOpenNotifs()}
                    className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-navy-850 text-slate-300 transition hover:border-accent-500/40 hover:text-white"
                  >
                    <Bell size={16} />
                    {unreadNotifications > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-white">
                        {unreadNotifications}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-white/10 bg-navy-850 p-3 shadow-2xl">
                      <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                          {locale === "tr" ? "Bildirimler" : "Notifications"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          className="text-slate-400 hover:text-white"
                        >
                          <X size={14} />
                        </button>
                      </div>
                      {notifications.length === 0 ? (
                        <p className="py-4 text-center text-xs text-slate-400">
                          {t.common.empty}
                        </p>
                      ) : (
                        <div className="max-h-72 space-y-2 overflow-y-auto">
                          {notifications.map((n) => (
                            <Link
                              key={n.id}
                              href={n.link || "/profile"}
                              onClick={() => setNotifOpen(false)}
                              className="block rounded-xl border border-white/5 bg-navy-900/70 p-2.5 transition hover:border-accent-500/40"
                            >
                              <p className="text-xs font-semibold text-white">
                                {locale === "tr" ? n.title_tr : n.title_en}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-400">
                                {locale === "tr" ? n.body_tr : n.body_en}
                              </p>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* User Menu */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(!userMenuOpen);
                      setNotifOpen(false);
                    }}
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-navy-850 py-1 pl-1 pr-2.5 transition hover:border-accent-500/40"
                  >
                    <AvatarBadge avatarId={user.avatarUrl} username={user.username} size="sm" />
                    <span className="hidden max-w-[110px] truncate text-xs font-semibold text-white sm:block">
                      {user.username}
                    </span>
                  </button>

                  {userMenuOpen && (
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-white/10 bg-navy-850 p-2 shadow-2xl">
                      <div className="mb-1 border-b border-white/10 px-3 py-2">
                        <p className="truncate text-sm font-semibold text-white">{user.displayName}</p>
                        <p className="truncate text-xs text-slate-400">@{user.username}</p>
                      </div>
                      <Link
                        href="/profile"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-white/5"
                      >
                        <User size={15} /> {t.nav.profile}
                      </Link>
                      <Link
                        href="/history"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-white/5"
                      >
                        <History size={15} /> {t.nav.history}
                      </Link>
                      <Link
                        href="/settings"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-white/5"
                      >
                        <Settings size={15} /> {t.nav.settings}
                      </Link>
                      {(user.role === "admin" || user.role === "moderator") && (
                        <Link
                          href="/admin"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-accent-300 hover:bg-accent-500/10"
                        >
                          <ShieldCheck size={15} /> {t.nav.admin}
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleLogout()}
                        className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-rose-300 hover:bg-rose-500/10"
                      >
                        <LogOut size={15} /> {t.nav.logout}
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  href="/login"
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-white/30 hover:text-white"
                >
                  {t.nav.login}
                </Link>
                <Link
                  href="/register"
                  className="rounded-lg bg-accent-600 px-3 py-1.5 text-xs font-semibold text-white shadow-glow transition hover:bg-accent-500"
                >
                  {t.nav.register}
                </Link>
              </div>
            )}

            {/* Mobile Hamburger */}
            <button
              type="button"
              aria-label="Menu"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-navy-850 text-slate-200 lg:hidden"
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-white/10 bg-navy-900 px-4 py-4 lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-navy-850 px-3 py-2.5 text-xs font-medium text-slate-200"
                  >
                    <Icon size={15} className="text-accent-400" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
            {!user && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl border border-white/15 py-2.5 text-center text-xs font-semibold text-white"
                >
                  {t.nav.login}
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl bg-accent-600 py-2.5 text-center text-xs font-semibold text-white"
                >
                  {t.nav.register}
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Deliberate Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-white/10 bg-navy-950/95 py-1.5 backdrop-blur-xl lg:hidden"
      >
        {[
          { href: "/play/computer", label: locale === "tr" ? "Motor" : "Engine", icon: Cpu },
          { href: "/play/online", label: locale === "tr" ? "Online" : "Online", icon: Swords },
          { href: "/puzzles", label: locale === "tr" ? "Bulmaca" : "Puzzles", icon: Puzzle },
          { href: "/learn", label: locale === "tr" ? "Akademi" : "Academy", icon: BookOpen },
          {
            href: user ? "/profile" : "/login",
            label: user ? t.nav.profile : t.nav.login,
            icon: User,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium ${
                active ? "text-accent-400" : "text-slate-400"
              }`}
            >
              <Icon size={18} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
