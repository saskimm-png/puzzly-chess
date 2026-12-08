"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Copy, KeyRound, Lock, Play, Share2, Users } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { TIME_CONTROL_PRESETS } from "@/lib/chess/time-controls";
import { AvatarBadge } from "@/components/chess/AvatarBadge";

interface RoomDetail {
  id: string;
  pin: string;
  creatorId: string;
  creatorUsername: string;
  creatorDisplayName: string;
  creatorAvatar: string;
  creatorColorPref: "w" | "b" | "random";
  creatorReady: boolean;
  guestId: string | null;
  guestUsername: string | null;
  guestDisplayName: string | null;
  guestAvatar: string | null;
  guestReady: boolean;
  timeControlLabel: string;
  status: string;
  gameId: string | null;
  expiresAt: string;
}

function PlayFriendInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pinParam = searchParams.get("pin")?.toUpperCase() || "";
  const { locale, t, user, pushToast } = useApp();

  const [colorPref, setColorPref] = useState<"w" | "b" | "random">("random");
  const [useCustomTc, setUseCustomTc] = useState(false);
  const [timeControl, setTimeControl] = useState("5+0");
  const [customMin, setCustomMin] = useState(10);
  const [customInc, setCustomInc] = useState(3);
  const [joinPinInput, setJoinPinInput] = useState("");
  const [room, setRoom] = useState<RoomDetail | null>(null);
  const [copiedType, setCopiedType] = useState<"pin" | "link" | null>(null);

  const loadRoom = useCallback(
    async (pin: string) => {
      const res = await fetch(`/api/rooms/${encodeURIComponent(pin)}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.room) {
        setRoom(data.room);
        if (data.room.status === "active" && data.room.gameId) {
          router.push(`/game/${data.room.gameId}`);
        }
      }
    },
    [router]
  );

  // Auto-join if ?pin=XXXXXX is opened by friend
  useEffect(() => {
    if (!user || !pinParam) return;
    const joinAndSubscribe = async () => {
      const res = await fetch("/api/rooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinParam }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || t.common.error, "error");
        return;
      }
      if (data.status === "active" && data.gameId) {
        router.push(`/game/${data.gameId}`);
        return;
      }
      await loadRoom(pinParam);
    };
    void joinAndSubscribe();
  }, [loadRoom, pinParam, pushToast, router, t.common.error, user]);

  // Live WS + polling while inside waiting room
  useEffect(() => {
    if (!room?.pin || room.status !== "waiting") return;
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      ws.onopen = () => {
        ws?.send(JSON.stringify({ type: "subscribe_room", pin: room.pin }));
      };
      ws.onmessage = (evt) => {
        const msg = JSON.parse(evt.data);
        if (msg.type === "room_started" && msg.gameId) {
          router.push(`/game/${msg.gameId}`);
        } else if (msg.type === "room_updated") {
          void loadRoom(room.pin);
        } else if (msg.type === "room_expired") {
          pushToast(locale === "tr" ? "Oda süresi doldu." : "Room expired.", "error");
          setRoom(null);
        }
      };
    } catch {
      // fallback polling
    }
    const timer = setInterval(() => void loadRoom(room.pin), 2000);
    return () => {
      clearInterval(timer);
      ws?.close();
    };
  }, [loadRoom, locale, pushToast, room?.pin, room?.status, router]);

  const handleCreateRoom = async () => {
    const payload = useCustomTc
      ? { colorPref, minutes: customMin, increment: customInc }
      : { colorPref, timeControl };
    const res = await fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast(data.error || t.common.error, "error");
      return;
    }
    router.replace(`/play/friend?pin=${data.room.pin}`);
    await loadRoom(data.room.pin);
  };

  const handleJoinByPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinPinInput.trim().toUpperCase();
    if (!clean) return;
    const res = await fetch("/api/rooms/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: clean }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast(data.error || t.common.error, "error");
      return;
    }
    if (data.status === "active" && data.gameId) {
      router.push(`/game/${data.gameId}`);
      return;
    }
    router.replace(`/play/friend?pin=${clean}`);
    await loadRoom(clean);
  };

  const handleToggleReady = async () => {
    if (!room) return;
    const res = await fetch(`/api/rooms/${room.pin}/ready`, { method: "POST" });
    if (res.ok) await loadRoom(room.pin);
  };

  const handleStartMatch = async () => {
    if (!room) return;
    const res = await fetch(`/api/rooms/${room.pin}/start`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      pushToast(data.error || t.common.error, "error");
      return;
    }
    if (data.gameId) router.push(`/game/${data.gameId}`);
  };

  const copyValue = async (type: "pin" | "link") => {
    if (!room) return;
    const text =
      type === "pin"
        ? room.pin
        : `${window.location.origin}/play/friend?pin=${room.pin}`;
    await navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="panel-surface rounded-3xl p-8 text-center">
          <Lock size={30} className="mx-auto text-accent-300" />
          <h1 className="mt-3 font-display text-2xl font-bold text-white">{t.room.title}</h1>
          <p className="mt-2 text-xs text-slate-400">{t.auth.authRequiredDesc}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href={pinParam ? `/login?next=${encodeURIComponent(`/play/friend?pin=${pinParam}`)}` : "/login"}
              className="rounded-xl bg-accent-600 px-5 py-2.5 text-xs font-bold text-white shadow-glow"
            >
              {t.nav.login}
            </Link>
            <Link
              href="/register"
              className="rounded-xl border border-white/15 px-5 py-2.5 text-xs font-semibold text-white"
            >
              {t.nav.register}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Waiting Room View
  if (room) {
    const isCreator = room.creatorId === user.id;
    const canStart = isCreator && Boolean(room.guestId) && room.creatorReady && room.guestReady;

    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <div className="panel-surface rounded-3xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-accent-300">
                {t.room.waitingRoom}
              </span>
              <h1 className="mt-1 font-display text-2xl font-bold text-white">
                {t.room.roomPin}:{" "}
                <span data-testid="room-pin-code" className="font-mono tracking-widest text-accent-300">
                  {room.pin}
                </span>
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                {room.timeControlLabel} · {t.room.friendlyNotice}
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void copyValue("pin")}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-navy-850 px-3.5 py-2 text-xs font-semibold text-white hover:border-accent-400"
              >
                {copiedType === "pin" ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                {copiedType === "pin" ? t.room.copied : t.room.copyPin}
              </button>
              <button
                type="button"
                onClick={() => void copyValue("link")}
                className="flex items-center gap-1.5 rounded-xl bg-accent-600/20 px-3.5 py-2 text-xs font-semibold text-accent-200 ring-1 ring-accent-500/40 hover:bg-accent-600/30"
              >
                {copiedType === "link" ? <Check size={14} className="text-emerald-400" /> : <Share2 size={14} />}
                {copiedType === "link" ? t.room.copied : t.room.copyLink}
              </button>
            </div>
          </div>

          {/* Players */}
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-navy-900/80 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase text-slate-400">
                  {t.room.creator}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    room.creatorReady
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-slate-700 text-slate-300"
                  }`}
                >
                  {room.creatorReady ? t.room.ready : t.room.notReady}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <AvatarBadge avatarId={room.creatorAvatar} username={room.creatorUsername} />
                <div>
                  <p className="font-bold text-white">{room.creatorDisplayName}</p>
                  <p className="text-xs text-slate-400">@{room.creatorUsername}</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-navy-900/80 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase text-slate-400">
                  {t.room.guest}
                </span>
                {room.guestId && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      room.guestReady
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-slate-700 text-slate-300"
                    }`}
                  >
                    {room.guestReady ? t.room.ready : t.room.notReady}
                  </span>
                )}
              </div>
              {room.guestId ? (
                <div className="mt-3 flex items-center gap-3">
                  <AvatarBadge
                    avatarId={room.guestAvatar}
                    username={room.guestUsername ?? "Guest"}
                  />
                  <div>
                    <p className="font-bold text-white">{room.guestDisplayName}</p>
                    <p className="text-xs text-slate-400">@{room.guestUsername}</p>
                  </div>
                </div>
              ) : (
                <div className="mt-4 text-xs text-slate-400">{t.room.waitingForFriend}</div>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleToggleReady()}
              className="rounded-xl border border-white/15 bg-navy-850 px-5 py-3 text-xs font-semibold text-white hover:border-accent-400"
            >
              {t.room.toggleReady}
            </button>
            {isCreator && (
              <button
                type="button"
                disabled={!canStart}
                onClick={() => void handleStartMatch()}
                data-testid="start-room-match-btn"
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent-600 px-6 py-3 text-sm font-bold text-white shadow-glow transition hover:bg-accent-500 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Play size={16} /> {t.room.startMatch}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">{t.room.title}</h1>
        <p className="mt-1 text-xs text-slate-400">{t.room.subtitle}</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Create Private Room */}
        <div className="panel-surface rounded-3xl p-6">
          <div className="flex items-center gap-2.5">
            <Users size={20} className="text-accent-300" />
            <h2 className="font-display text-lg font-bold text-white">{t.room.createRoom}</h2>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-300">{t.play.color}</label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(["w", "random", "b"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColorPref(c)}
                    className={`rounded-xl border py-2 text-xs font-semibold ${
                      colorPref === c
                        ? "border-accent-400 bg-accent-600/25 text-white"
                        : "border-white/10 bg-navy-900/70 text-slate-300"
                    }`}
                  >
                    {c === "w" ? t.play.white : c === "b" ? t.play.black : t.play.random}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">
                  {t.play.timeControl}
                </label>
                <button
                  type="button"
                  onClick={() => setUseCustomTc(!useCustomTc)}
                  className="text-xs font-semibold text-accent-300 hover:underline"
                >
                  {useCustomTc ? "Presets" : t.play.custom}
                </button>
              </div>

              {useCustomTc ? (
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] text-slate-400">{t.play.minutes}</span>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={customMin}
                      onChange={(e) => setCustomMin(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2 font-mono text-sm text-white"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400">{t.play.increment}</span>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={customInc}
                      onChange={(e) => setCustomInc(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2 font-mono text-sm text-white"
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {TIME_CONTROL_PRESETS.map((tc) => (
                    <button
                      key={tc.id}
                      type="button"
                      onClick={() => setTimeControl(tc.label)}
                      className={`rounded-xl border px-3 py-2 font-mono text-xs font-semibold ${
                        timeControl === tc.label
                          ? "border-accent-400 bg-accent-600/25 text-white"
                          : "border-white/10 bg-navy-900/70 text-slate-300"
                      }`}
                    >
                      {tc.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleCreateRoom()}
              data-testid="create-room-btn"
              className="w-full rounded-2xl bg-accent-600 py-3.5 text-sm font-bold text-white shadow-glow transition hover:bg-accent-500"
            >
              {t.room.createRoom}
            </button>
          </div>
        </div>

        {/* Join Room by PIN */}
        <form onSubmit={handleJoinByPin} className="panel-surface flex flex-col justify-between rounded-3xl p-6">
          <div>
            <div className="flex items-center gap-2.5">
              <KeyRound size={20} className="text-accent-300" />
              <h2 className="font-display text-lg font-bold text-white">{t.room.joinRoom}</h2>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              {locale === "tr"
                ? "Arkadaşının paylaştığı 6 haneli PIN kodunu aşağıya gir."
                : "Enter the 6-character PIN shared by your friend."}
            </p>
            <input
              type="text"
              required
              maxLength={10}
              value={joinPinInput}
              onChange={(e) => setJoinPinInput(e.target.value.toUpperCase())}
              placeholder="e.g. A7K9P2"
              data-testid="join-pin-input"
              className="mt-5 w-full rounded-2xl border border-white/15 bg-navy-950 px-4 py-4 text-center font-mono text-xl font-bold uppercase tracking-[0.25em] text-white placeholder:text-slate-600"
            />
          </div>

          <button
            type="submit"
            data-testid="join-room-submit"
            className="mt-6 w-full rounded-2xl border border-accent-500/40 bg-accent-600/20 py-3.5 text-sm font-bold text-white transition hover:bg-accent-600/35"
          >
            {t.room.joinBtn}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function PlayFriendPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-slate-400">Loading...</div>}>
      <PlayFriendInner />
    </Suspense>
  );
}
