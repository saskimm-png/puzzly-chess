"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getDictionary, type Dictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/types";
import type { AuthenticatedUser } from "@/lib/services/auth-service";

export interface UserRatingSummary {
  category: "bullet" | "blitz" | "rapid" | "puzzle";
  rating: number;
  peak_rating: number;
  games_played: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  text: string;
}

interface AppContextValue {
  locale: Locale;
  t: Dictionary;
  setLocale: (next: Locale) => Promise<void>;
  user: AuthenticatedUser | null;
  ratings: UserRatingSummary[];
  unreadNotifications: number;
  authLoading: boolean;
  refreshAuth: () => Promise<void>;
  pushToast: (text: string, type?: ToastMessage["type"]) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  initialLocale,
  initialUser,
  children,
}: {
  initialLocale: Locale;
  initialUser: AuthenticatedUser | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [user, setUser] = useState<AuthenticatedUser | null>(initialUser);
  const [ratings, setRatings] = useState<UserRatingSummary[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [authLoading, setAuthLoading] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((text: string, type: ToastMessage["type"] = "info") => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const refreshAuth = useCallback(async () => {
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        setRatings(data.ratings ?? []);
        setUnreadNotifications(data.unreadNotifications ?? 0);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const setLocale = useCallback(
    async (next: Locale) => {
      setLocaleState(next);
      try {
        await fetch("/api/locale", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ locale: next }),
        });
        router.refresh();
      } catch {
        // ignore
      }
    },
    [router]
  );

  const t = getDictionary(locale);

  return (
    <AppContext.Provider
      value={{
        locale,
        t,
        setLocale,
        user,
        ratings,
        unreadNotifications,
        authLoading,
        refreshAuth,
        pushToast,
      }}
    >
      {children}
      {/* Toast Notification Stack */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 right-4 z-50 flex max-w-sm flex-col gap-2 md:bottom-5"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto rounded-xl border px-4 py-3 text-sm font-medium shadow-xl backdrop-blur-md transition-all ${
              toast.type === "error"
                ? "border-rose-500/40 bg-rose-950/90 text-rose-100"
                : toast.type === "success"
                  ? "border-emerald-500/40 bg-emerald-950/90 text-emerald-100"
                  : "border-accent-500/40 bg-navy-800/95 text-slate-100"
            }`}
          >
            {toast.text}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
