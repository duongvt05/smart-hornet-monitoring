"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronLeft, ChevronRight, Grid2x2, Grid3x3, Maximize2, VideoOff } from "lucide-react";
import { useNotifications } from "@/lib/hooks/use-notifications";
import {
  HistoryEvent,
  SOURCE_TYPE_LABEL,
  Station,
  eventImage,
  eventLevel,
  fetchHistory,
  fetchStations,
  speciesOf,
  splitStationName,
  timeAgo,
  topConfidence,
} from "@/lib/hornet";
import { LevelBadge } from "@/components/site/ui";
import { cn } from "@/lib/utils";

type Layout = 4 | 9;

const LEGEND = [
  { c: "#DA3A2A", l: "Ong bắp cày nguy hiểm" },
  { c: "#E0911C", l: "Loài cần theo dõi" },
  { c: "#2DAA5F", l: "Ong có lợi" },
];

function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function osdTime(d: Date | null) {
  if (!d) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** Trạm vừa thấy ong bắp cày trong 2 phút gần đây. */
function isAlarming(s: Station) {
  if (!s.lastEventAt || !s.lastSeverity) return false;
  if (!["critical", "warning"].includes(s.lastSeverity)) return false;
  return Date.now() - new Date(s.lastEventAt).getTime() < 120e3;
}

export default function CameraWall({ focusId }: { focusId: string | null }) {
  const router = useRouter();
  const now = useClock();
  const { notifications } = useNotifications();
  const [stations, setStations] = useState<Station[]>([]);
  const [events, setEvents] = useState<HistoryEvent[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [layout, setLayout] = useState<Layout>(4);
  const [page, setPage] = useState(0);

  const load = useCallback(async () => {
    try {
      const [s, h] = await Promise.all([fetchStations(), fetchHistory(300)]);
      setStations(s);
      setEvents(h);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (notifications.length) load();
  }, [notifications.length, load]);

  const pages = Math.max(1, Math.ceil(stations.length / layout));
  useEffect(() => setPage((p) => Math.min(p, pages - 1)), [pages]);
  const shown = stations.slice(page * layout, page * layout + layout);

  const online = stations.filter((s) => s.online).length;
  const threats = stations.reduce((n, s) => n + s.threats24h, 0);
  const focus = focusId ? stations.find((s) => s.id === focusId) || null : null;

  const open = (id: string | null) => router.push(id ? `/live-detection?station=${id}` : "/live-detection", { scroll: false });

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#0E0E0D] text-[#E8E6E1]">
      {/* ─── Thanh điều khiển ─── */}
      <div className="border-b border-[#24231F]">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex items-center gap-4">
            {focus && (
              <button
                onClick={() => open(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#2E2D29] hover:bg-[#1A1917]"
                aria-label="Về tất cả camera"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div>
              <h1 className="text-xl font-semibold text-white sm:text-2xl">{focus ? splitStationName(focus.name).title : "Phòng giám sát"}</h1>
              <p className="mt-0.5 text-sm text-[#9C9890]">
                {focus
                  ? `${splitStationName(focus.name).code || focus.id} · ${focus.location}`
                  : loaded
                    ? `${stations.length} trạm · ${online} đang hoạt động · ${threats} lần có ong bắp cày trong 24 giờ`
                    : "Đang kết nối các trạm…"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="hidden font-mono text-sm tabular-nums text-[#9C9890] sm:inline">{osdTime(now)}</span>
            {!focus && (
              <div className="flex rounded-lg border border-[#2E2D29] p-0.5">
                {(
                  [
                    { v: 4, icon: Grid2x2, l: "4 khung" },
                    { v: 9, icon: Grid3x3, l: "9 khung" },
                  ] as const
                ).map((o) => (
                  <button
                    key={o.v}
                    onClick={() => {
                      setLayout(o.v);
                      setPage(0);
                    }}
                    className={cn(
                      "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors",
                      layout === o.v ? "bg-[#2A2925] text-white" : "text-[#9C9890] hover:text-white"
                    )}
                    aria-label={o.l}
                  >
                    <o.icon className="h-4 w-4" />
                    <span className="hidden sm:inline">{o.l}</span>
                  </button>
                ))}
              </div>
            )}
            <Link
              href="/live-detection?tab=upload"
              className="rounded-lg bg-[#E8A317] px-3.5 py-2 text-sm font-medium text-[#1B1A17] hover:bg-[#F0B43A]"
            >
              Thử với ảnh của bạn
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6 lg:px-8">
        {error && stations.length === 0 ? (
          <div className="flex aspect-video flex-col items-center justify-center rounded-xl border border-dashed border-[#2E2D29] text-center">
            <VideoOff className="h-8 w-8 text-[#6B6862]" />
            <p className="mt-3 text-white">Không kết nối được máy chủ</p>
            <p className="mt-1 text-sm text-[#9C9890]">Kiểm tra backend đang chạy rồi tải lại trang.</p>
          </div>
        ) : !loaded ? (
          <div className="grid gap-3 md:grid-cols-2">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="aspect-video animate-pulse rounded-xl bg-[#1A1917]" />
            ))}
          </div>
        ) : focus ? (
          <FocusView station={focus} events={events.filter((e) => e.cameraId === focus.id)} now={now} />
        ) : (
          <>
            <div className={cn("grid gap-3", layout === 4 ? "md:grid-cols-2" : "sm:grid-cols-2 xl:grid-cols-3")}>
              {shown.map((s) => (
                <CameraTile key={s.id} station={s} now={now} onOpen={() => open(s.id)} />
              ))}
            </div>

            {pages > 1 && (
              <div className="mt-5 flex items-center justify-center gap-3">
                <button
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#2E2D29] hover:bg-[#1A1917] disabled:opacity-30"
                  aria-label="Trang trước"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div className="flex gap-1.5">
                  {Array.from({ length: pages }, (_, i) => (
                    <button
                      key={i}
                      onClick={() => setPage(i)}
                      className={cn("h-2 rounded-full transition-all", i === page ? "w-6 bg-[#E8A317]" : "w-2 bg-[#3A3934] hover:bg-[#55534D]")}
                      aria-label={`Trang ${i + 1}`}
                    />
                  ))}
                </div>
                <button
                  onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}
                  disabled={page === pages - 1}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#2E2D29] hover:bg-[#1A1917] disabled:opacity-30"
                  aria-label="Trang sau"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <span className="ml-1 text-sm tabular-nums text-[#9C9890]">
                  Trạm {page * layout + 1}–{Math.min(stations.length, (page + 1) * layout)} / {stations.length}
                </span>
              </div>
            )}

            <div className="mt-6 flex flex-col gap-3 border-t border-[#24231F] pt-5 text-sm text-[#9C9890] md:flex-row md:items-center md:justify-between">
              <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
                {LEGEND.map((l) => (
                  <li key={l.l} className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-[3px] border-2" style={{ borderColor: l.c }} />
                    {l.l}
                  </li>
                ))}
              </ul>
              <p>Khung màu là kết quả nhận diện do máy chủ vẽ trên từng khung hình. Bấm vào một camera để phóng to.</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ─── Một khung camera ─── */
function StreamView({ station, live, big }: { station: Station; live: boolean; big?: boolean }) {
  const [state, setState] = useState<"loading" | "playing" | "failed">("loading");
  useEffect(() => setState("loading"), [station.id, live]);

  if (!station.online) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-[repeating-linear-gradient(0deg,#141413_0px,#141413_2px,#191917_2px,#191917_4px)]">
        <VideoOff className={cn("text-[#55534D]", big ? "h-10 w-10" : "h-7 w-7")} />
        <p className="mt-2 font-mono text-xs uppercase tracking-[0.2em] text-[#6B6862]">
          {station.sourceType === "missing" ? "Mất tín hiệu" : "Trạm đang tắt"}
        </p>
      </div>
    );
  }

  if (!station.streamable) {
    return station.lastImage ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={station.lastImage} alt="" className="absolute inset-0 h-full w-full object-cover" />
    ) : (
      <div className="absolute inset-0 flex items-center justify-center text-sm text-[#6B6862]">Chưa nhận ảnh nào từ trạm này</div>
    );
  }

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={station.thumbnailUrl}
        alt=""
        className={cn("absolute inset-0 h-full w-full object-cover transition-opacity duration-500", state === "playing" ? "opacity-0" : "opacity-60")}
      />
      {live && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={station.streamUrl}
          alt={`Hình trực tiếp ${station.name}`}
          onLoad={() => setState("playing")}
          onError={() => setState("failed")}
          className={cn("absolute inset-0 h-full w-full", big ? "object-contain" : "object-cover")}
        />
      )}
      {state !== "playing" && (
        <p className="absolute inset-0 flex items-center justify-center font-mono text-xs uppercase tracking-[0.2em] text-white">
          {state === "failed" ? "Không mở được camera" : "Đang kết nối…"}
        </p>
      )}
    </>
  );
}

function Osd({ station, now, big }: { station: Station; now: Date | null; big?: boolean }) {
  const n = splitStationName(station.name);
  const isLive = station.online && station.streamable;
  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-gradient-to-b from-[rgba(0,0,0,0.6)] to-transparent p-3 sm:p-4">
        <div className="flex items-center gap-2">
          {station.online ? (
            <span className="flex items-center gap-1.5 rounded bg-[rgba(0,0,0,0.45)] px-2 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-white backdrop-blur-sm">
              <span className="relative flex h-2 w-2">
                {isLive && <span className="live-ping absolute inset-0 rounded-full bg-[#FF4D3D]" />}
                <span className={cn("relative h-2 w-2 rounded-full", isLive ? "bg-[#FF4D3D]" : "bg-[#E8A317]")} />
              </span>
              {isLive ? "Trực tiếp" : "Ảnh định kỳ"}
            </span>
          ) : null}
          <span className="rounded bg-[rgba(0,0,0,0.45)] px-2 py-1 font-mono text-[11px] uppercase tracking-wider text-white backdrop-blur-sm">
            {n.code || station.id}
          </span>
        </div>
        <span className={cn("font-mono tabular-nums text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.8)]", big ? "text-sm" : "text-[11px]")}>
          {osdTime(now)}
        </span>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-[rgba(0,0,0,0.75)] to-transparent p-3 pt-10 sm:p-4 sm:pt-12">
        <div className="min-w-0">
          <p className={cn("truncate font-medium text-white", big ? "text-lg" : "text-[15px]")}>{n.title}</p>
          <p className="truncate text-xs text-[rgba(255,255,255,0.7)]">{station.location}</p>
        </div>
        {station.threats24h > 0 && (
          <span className="shrink-0 rounded-full bg-[#B42318] px-2.5 py-1 text-xs font-medium text-white">
            {station.threats24h} lần / 24 giờ
          </span>
        )}
      </div>
    </>
  );
}

function CameraTile({ station, now, onOpen }: { station: Station; now: Date | null; onOpen: () => void }) {
  const alarm = isAlarming(station);
  return (
    <button
      onClick={onOpen}
      className={cn(
        "group relative aspect-video w-full overflow-hidden rounded-xl bg-black text-left ring-1 transition-shadow",
        alarm ? "ring-2 ring-[#FF4D3D] shadow-[0_0_0_4px_rgba(255,77,61,0.25)]" : "ring-[#24231F] hover:ring-[#E8A317]"
      )}
    >
      <StreamView station={station} live />
      <Osd station={station} now={now} />
      {alarm && (
        <span className="absolute left-1/2 top-3 -translate-x-1/2 animate-pulse rounded bg-[#B42318] px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-white">
          Phát hiện ong bắp cày
        </span>
      )}
      <span className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[rgba(0,0,0,0.5)] text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
        <Maximize2 className="h-4 w-4" />
      </span>
    </button>
  );
}

/* ─── Xem một trạm ─── */
function FocusView({ station, events, now }: { station: Station; events: HistoryEvent[]; now: Date | null }) {
  const recent = useMemo(() => events.slice(0, 6), [events]);
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px] [&>*]:min-w-0">
      <div className="relative aspect-video overflow-hidden rounded-xl bg-black ring-1 ring-[#24231F]">
        <StreamView station={station} live big />
        <Osd station={station} now={now} big />
      </div>

      <aside className="space-y-4">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-[#24231F]">
          {[
            { l: "Ghi nhận 24 giờ", v: station.events24h },
            { l: "Có ong bắp cày", v: station.threats24h, red: station.threats24h > 0 },
          ].map((x) => (
            <div key={x.l} className="bg-[#161615] px-4 py-3.5">
              <p className="text-xs text-[#9C9890]">{x.l}</p>
              <p className={cn("mt-1 text-2xl font-semibold tabular-nums", x.red ? "text-[#FF6B5B]" : "text-white")}>{x.v}</p>
            </div>
          ))}
        </div>

        <dl className="space-y-2.5 rounded-xl bg-[#161615] p-4 text-sm">
          {[
            ["Nguồn hình", SOURCE_TYPE_LABEL[station.sourceType]],
            ["Thiết bị", station.device || "—"],
            ["Lần cuối", station.lastEventAt ? timeAgo(station.lastEventAt) : "Chưa có"],
            ...(station.temperature != null
              ? [["Nhiệt độ, độ ẩm", `${station.temperature}°C${station.humidity != null ? `, ${station.humidity}%` : ""}`]]
              : []),
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-[#9C9890]">{k}</dt>
              <dd className="text-right text-white">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="rounded-xl bg-[#161615]">
          <div className="flex items-center justify-between px-4 pt-4">
            <p className="text-sm font-medium text-white">Ghi nhận gần đây</p>
            <Link href={`/analytics?station=${station.id}`} className="text-xs text-[#E8A317] hover:underline">
              Xem phân tích
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="px-4 py-6 text-sm text-[#9C9890]">Trạm này chưa ghi nhận lần nào.</p>
          ) : (
            <ul className="mt-2 pb-2">
              {recent.map((ev) => {
                const sp = speciesOf(ev.dominantSpecies);
                return (
                  <li key={ev.id}>
                    <Link href={`/analytics?id=${ev.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#1E1D1B]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={eventImage(ev)} onError={(e) => (e.currentTarget.src = sp.image)} alt="" className="h-10 w-14 shrink-0 rounded object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-white">{sp.name}</p>
                        <p className="text-xs text-[#9C9890]">
                          {timeAgo(ev.timestamp)} · {topConfidence(ev)}%
                        </p>
                      </div>
                      <LevelBadge level={eventLevel(ev)} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <ul className="space-y-1.5 px-1 text-xs text-[#9C9890]">
          {LEGEND.map((l) => (
            <li key={l.l} className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-[3px] border-2" style={{ borderColor: l.c }} />
              {l.l}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
