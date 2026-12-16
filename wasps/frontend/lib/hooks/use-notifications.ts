"use client";

/**
 * Cảnh báo thời gian thực trên trình duyệt.
 *
 * Backend đẩy một sự kiện qua SSE (/events) mỗi khi một trạm thấy ong bắp cày
 * đạt mức cảnh báo đã cài (xem trang Quản trị → Thông báo). Hook này:
 *   1. giữ một kết nối SSE duy nhất cho cả tab,
 *   2. lưu 100 cảnh báo gần nhất vào localStorage để hiện số "chưa xem",
 *   3. tuỳ cài đặt trên máy này: bật thông báo của hệ điều hành và âm báo.
 */

import { useCallback, useEffect, useState } from "react";
import type { Notification } from "@/lib/types";
import { API_BASE } from "@/lib/api-config";

const STORAGE_KEY = "hornet_notifications";
const LOCAL_PREFS_KEY = "hornet_notify_local";

export type LiveStatus = "connecting" | "open" | "closed";

export interface LocalNotifyPrefs {
  desktop: boolean;
  sound: boolean;
}

const DEFAULT_PREFS: LocalNotifyPrefs = { desktop: false, sound: false };

function readJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

function loadNotifications(): Notification[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

// ─── Trạng thái dùng chung ngoài React ───────────────────────────────────────
let shared: Notification[] = loadNotifications();
let liveStatus: LiveStatus = "connecting";
let prefs: LocalNotifyPrefs = readJSON(LOCAL_PREFS_KEY, DEFAULT_PREFS);
const listeners = new Set<() => void>();

function broadcast() {
  listeners.forEach((fn) => fn());
}

function mutate(updater: (prev: Notification[]) => Notification[]) {
  shared = updater(shared);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(shared.slice(0, 100)));
  } catch {}
  broadcast();
}

export function getLocalPrefs(): LocalNotifyPrefs {
  return prefs;
}

export function setLocalPrefs(next: Partial<LocalNotifyPrefs>) {
  prefs = { ...prefs, ...next };
  try {
    localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(prefs));
  } catch {}
  broadcast();
}

const LEVEL_TEXT: Record<string, string> = {
  critical: "Nguy hiểm",
  warning: "Cần theo dõi",
  info: "Thông tin",
};

function speciesLabel(raw?: string | null) {
  return (raw || "chưa rõ loài").replace(/_/g, " ").replace(/\s*\(.*\)\s*$/, "");
}

/** Âm báo ngắn hai nốt, không cần tệp âm thanh. */
export function playAlertSound() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new Ctx();
    [880, 660].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.2, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.start(t);
      osc.stop(t + 0.17);
    });
    setTimeout(() => ctx.close(), 600);
  } catch {}
}

function showDesktopNotification(n: Notification) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (window.Notification.permission !== "granted") return;
  try {
    const native = new window.Notification(n.title, {
      body: n.message,
      icon: n.imageUrl,
      tag: n.id,
    });
    native.onclick = () => {
      window.focus();
      if (n.link) window.location.href = n.link;
      native.close();
    };
  } catch {}
}

// ─── Kết nối SSE: chỉ một kết nối cho cả tab ─────────────────────────────────
let es: EventSource | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let started = false;

function setStatus(next: LiveStatus) {
  if (liveStatus !== next) {
    liveStatus = next;
    broadcast();
  }
}

function connect() {
  if (es && es.readyState !== EventSource.CLOSED) return;
  setStatus("connecting");
  es = new EventSource(`${API_BASE}/events`);

  es.onopen = () => setStatus("open");

  es.onmessage = (e) => {
    const data = e.data?.trim();
    if (!data || data === "connected" || data.startsWith(":")) return;
    try {
      const raw = JSON.parse(data);
      if (!raw.dominantSpecies || !raw.count) return;
      const id = `notif-${raw.id}`;
      if (shared.some((n) => n.id === id)) return;

      const level = raw.overallSeverity as string;
      const notif: Notification = {
        id,
        title: `${LEVEL_TEXT[level] || "Cảnh báo"}: ${speciesLabel(raw.dominantCommonName || raw.dominantSpecies)}`,
        message: `${raw.cameraName || "Một trạm"} · ${raw.threatCount ?? raw.count} con`,
        timestamp: raw.timestamp,
        type: level === "critical" ? "alert" : level === "warning" ? "warning" : "info",
        read: false,
        nestId: raw.cameraId,
        location: raw.location,
        species: raw.dominantSpecies,
        confidence: raw.detections?.[0]?.confidence,
        link: `/dashboard/detection-history?id=${raw.id}`,
        imageUrl: raw.annotatedUrl ? `${API_BASE}${raw.annotatedUrl}` : raw.thumbnail ? `${API_BASE}${raw.thumbnail}` : undefined,
      };
      mutate((prev) => [notif, ...prev]);
      if (prefs.desktop) showDesktopNotification(notif);
      if (prefs.sound) playAlertSound();
    } catch {}
  };

  es.onerror = () => {
    es?.close();
    es = null;
    setStatus("closed");
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = setTimeout(connect, 4000);
  };
}

function ensureStarted() {
  if (typeof window === "undefined" || started) return;
  started = true;
  connect();
  window.addEventListener("beforeunload", () => {
    if (retryTimer) clearTimeout(retryTimer);
    es?.close();
  });
}

export function useNotifications() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const rerender = () => setTick((t) => t + 1);
    listeners.add(rerender);
    ensureStarted();
    return () => {
      listeners.delete(rerender);
    };
  }, []);

  const markAsRead = useCallback((id: string) => {
    mutate((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllAsRead = useCallback(() => {
    mutate((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearAllNotifications = useCallback(() => mutate(() => []), []);

  return {
    notifications: shared,
    unread: shared.filter((n) => !n.read).length,
    liveStatus,
    prefs,
    markAsRead,
    markAllAsRead,
    clearAllNotifications,
  };
}
