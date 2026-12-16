"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/lib/hooks/use-notifications";
import { API_V1, getAuthHeaders } from "@/lib/api-config";
import {
  HistoryEvent,
  NotifyConfig,
  Station,
  eventImage,
  eventLevel,
  fetchHistory,
  fetchNotifyConfig,
  fetchStations,
  isSameDay,
  isThreat,
  speciesOf,
  splitStationName,
  timeAgo,
} from "@/lib/hornet";
import { EmptyState, LevelBadge, Notice, PageHeader, Panel } from "@/components/admin/admin-ui";
import { cn } from "@/lib/utils";

export default function DashboardOverview() {
  const { user } = useAuth();
  const { notifications, liveStatus } = useNotifications();
  const [events, setEvents] = useState<HistoryEvent[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [notify, setNotify] = useState<NotifyConfig | null>(null);
  const [monitor, setMonitor] = useState<{ enabled: boolean; scanning: string[] } | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [offline, setOffline] = useState(false);

  const load = useCallback(async () => {
    const [h, s, n, m] = await Promise.allSettled([
      fetchHistory(500),
      fetchStations(),
      fetchNotifyConfig(),
      fetch(`${API_V1}/monitor/config`, { headers: getAuthHeaders(), cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ]);
    if (h.status === "fulfilled") setEvents(h.value);
    if (s.status === "fulfilled") setStations(s.value);
    if (n.status === "fulfilled") setNotify(n.value);
    if (m.status === "fulfilled") setMonitor(m.value);
    setOffline(h.status === "rejected" && s.status === "rejected");
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (notifications.length) load();
  }, [notifications.length, load]);

  const day = useMemo(() => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const today = events.filter((e) => isSameDay(e.timestamp));
    const prev = events.filter((e) => isSameDay(e.timestamp, yesterday));
    return {
      total: today.length,
      danger: today.filter((e) => eventLevel(e) === "danger").length,
      watch: today.filter((e) => eventLevel(e) === "watch").length,
      prevThreats: prev.filter(isThreat).length,
      threats: today.filter(isThreat).length,
    };
  }, [events]);

  const recentThreats = events.filter(isThreat).slice(0, 6);
  const busyStations = [...stations].sort((a, b) => b.threats24h - a.threats24h || a.name.localeCompare(b.name, "vi"));
  const onlineCount = stations.filter((s) => s.online).length;
  const telegramActive = !!notify && notify.hasTelegramToken && !!notify.telegramChatId && notify.telegramEnabled;

  const hour = new Date().getHours();
  const greet = hour < 11 ? "Chào buổi sáng" : hour < 18 ? "Chào buổi chiều" : "Chào buổi tối";
  const diff = day.threats - day.prevThreats;

  const health = [
    {
      label: "Máy chủ",
      value: liveStatus === "open" ? "Đang kết nối" : liveStatus === "connecting" ? "Đang kết nối lại" : "Mất kết nối",
      ok: liveStatus === "open",
      href: "/dashboard/notifications",
    },
    {
      label: "Trạm hoạt động",
      value: loaded ? `${onlineCount} trên ${stations.length}` : "…",
      ok: stations.length > 0 && onlineCount === stations.length,
      href: "/dashboard/cameras",
    },
    {
      label: "Giám sát liên tục",
      value: monitor ? (monitor.enabled ? `Đang quét ${monitor.scanning.length} trạm` : "Đang tắt") : "…",
      ok: !!monitor?.enabled,
      href: "/dashboard/cameras",
    },
    {
      label: "Gửi Telegram",
      value: notify ? (telegramActive ? "Đang gửi" : "Chưa cài") : "…",
      ok: telegramActive,
      href: "/dashboard/notifications",
    },
  ];

  return (
    <div>
      <PageHeader
        title={`${greet}, ${user?.full_name?.trim() || user?.username}`}
        description={new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      />

      {offline && (
        <div className="mb-6">
          <Notice tone="danger">
            Không kết nối được máy chủ. Kiểm tra backend đang chạy rồi{" "}
            <button onClick={load} className="underline">
              thử lại
            </button>
            .
          </Notice>
        </div>
      )}

      {/* ─── Tình trạng hệ thống ─── */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {health.map((h) => (
          <Link key={h.label} href={h.href} className="group rounded-xl border border-border bg-card px-4 py-3.5 hover:border-[#CFCBC3]">
            <p className="flex items-center justify-between text-xs text-muted-foreground">
              {h.label}
              <ChevronRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
            </p>
            <p className="mt-1 flex items-center gap-2 text-sm font-medium">
              <span className={cn("h-2 w-2 rounded-full", h.ok ? "bg-[#18794E]" : "bg-[#B54708]")} />
              {h.value}
            </p>
          </Link>
        ))}
      </div>

      {notify && !telegramActive && (
        <div className="mt-4">
          <Notice tone="warn">
            Cảnh báo mới chỉ hiện trên trang này, chưa được gửi về điện thoại.{" "}
            <Link href="/dashboard/notifications" className="font-medium underline">
              Cài Telegram
            </Link>
          </Notice>
        </div>
      )}

      {/* ─── Hôm nay ─── */}
      <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border lg:grid-cols-4">
        {[
          { l: "Lần ghi nhận hôm nay", v: day.total },
          { l: "Nguy hiểm", v: day.danger, c: "#B42318" },
          { l: "Cần theo dõi", v: day.watch, c: "#B54708" },
          {
            l: "Ong bắp cày so với hôm qua",
            v: diff === 0 ? "Bằng" : diff > 0 ? `+${diff}` : `${diff}`,
            c: diff > 0 ? "#B42318" : diff < 0 ? "#18794E" : undefined,
          },
        ].map((s) => (
          <div key={s.l} className="bg-card px-5 py-4">
            <p className="text-sm text-muted-foreground">{s.l}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums" style={{ color: s.v && s.v !== "Bằng" ? s.c : undefined }}>
              {loaded ? s.v : "–"}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel
          title="Ong bắp cày gần đây"
          action={
            <Link href="/dashboard/detection-history" className="text-sm link-underline">
              Nhật ký
            </Link>
          }
          bodyClassName="p-0"
        >
          {loaded && recentThreats.length === 0 ? (
            <EmptyState title="Chưa có lần nào">Các trạm chưa ghi nhận ong bắp cày.</EmptyState>
          ) : (
            <ul className="divide-y divide-border">
              {recentThreats.map((ev) => {
                const sp = speciesOf(ev.dominantSpecies);
                return (
                  <li key={ev.id}>
                    <Link href={`/dashboard/detection-history?id=${ev.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-secondary">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={eventImage(ev)} onError={(e) => (e.currentTarget.src = sp.image)} alt="" className="h-12 w-[72px] shrink-0 rounded-md object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{sp.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {ev.cameraName} · {timeAgo(ev.timestamp)}
                        </p>
                      </div>
                      <LevelBadge level={eventLevel(ev)} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel
          title="Các trạm trong 24 giờ"
          action={
            <Link href="/dashboard/cameras" className="text-sm link-underline">
              Camera vườn
            </Link>
          }
          bodyClassName="p-0"
        >
          <ul className="divide-y divide-border">
            {busyStations.map((s) => {
              const n = splitStationName(s.name);
              return (
                <li key={s.id}>
                  <Link href={`/dashboard/cameras/${s.id}`} className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-secondary">
                    <div className="min-w-0">
                      <p className="truncate text-sm">
                        {n.code && <span className="text-muted-foreground">{n.code} · </span>}
                        {n.title}
                      </p>
                    </div>
                    <span
                      className="shrink-0 text-xs"
                      style={{ color: !s.online ? "#9C9890" : s.threats24h ? "#B42318" : "#6B6862" }}
                    >
                      {!s.online ? "Tắt" : s.threats24h ? `${s.threats24h} lần` : "Yên tĩnh"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
