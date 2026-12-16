"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import SiteHeader from "@/components/site/site-header";
import SiteFooter from "@/components/site/site-footer";
import { LevelBadge, Modal } from "@/components/site/ui";
import { Reveal } from "@/components/site/motion";
import { useNotifications } from "@/lib/hooks/use-notifications";
import {
  HistoryEvent,
  LEVELS,
  SOURCE_LABEL,
  SPECIES,
  eventImage,
  eventLevel,
  fetchHistory,
  formatDateTime,
  isThreat,
  speciesOf,
  splitStationName,
  timeAgo,
  topConfidence,
} from "@/lib/hornet";
import { cn } from "@/lib/utils";

type Period = "24h" | "7d" | "30d";
const HOUR = 3600e3;
const DAY = 24 * HOUR;
const PERIODS: { id: Period; label: string; buckets: number; size: number }[] = [
  { id: "24h", label: "24 giờ", buckets: 24, size: HOUR },
  { id: "7d", label: "7 ngày", buckets: 7, size: DAY },
  { id: "30d", label: "30 ngày", buckets: 30, size: DAY },
];

type Metric = "total" | "threats" | "danger" | "stations";
const METRICS: { id: Metric; label: string; color: string; bad?: boolean }[] = [
  { id: "total", label: "Lần ghi nhận", color: "#1B1A17" },
  { id: "threats", label: "Có ong bắp cày", color: "#B42318", bad: true },
  { id: "danger", label: "Loài nguy hiểm", color: "#B42318", bad: true },
  { id: "stations", label: "Trạm bị ghé", color: "#8A5A00", bad: true },
];

const selectCls =
  "h-9 rounded-lg border border-input bg-background px-3 text-sm focus:border-[#E8A317] focus:outline-none focus:ring-2 focus:ring-[#E8A317]/25";

function bucketStart(period: Period) {
  const p = PERIODS.find((x) => x.id === period)!;
  const now = new Date();
  if (period === "24h") {
    now.setMinutes(0, 0, 0);
    return now.getTime() - (p.buckets - 1) * HOUR;
  }
  now.setHours(0, 0, 0, 0);
  return now.getTime() - (p.buckets - 1) * DAY;
}

function measure(list: HistoryEvent[], m: Metric) {
  if (m === "total") return list.length;
  if (m === "threats") return list.filter(isThreat).length;
  if (m === "danger") return list.filter((e) => eventLevel(e) === "danger").length;
  return new Set(list.filter(isThreat).map((e) => e.cameraId)).size;
}

function AnalyticsContent() {
  const params = useSearchParams();
  const router = useRouter();
  const { notifications } = useNotifications();

  const [events, setEvents] = useState<HistoryEvent[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<Period>((params.get("period") as Period) || "24h");
  const [metric, setMetric] = useState<Metric>("threats");
  const [species, setSpecies] = useState(params.get("species") || "all");
  const [station, setStation] = useState(params.get("station") || "all");
  const [limit, setLimit] = useState(8);
  const selectedId = params.get("id");

  const load = useCallback(async () => {
    try {
      setEvents(await fetchHistory(1000));
      setError(null);
    } catch {
      setError("Không tải được dữ liệu. Kiểm tra backend đang chạy.");
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (notifications.length) load();
  }, [notifications.length, load]);

  const p = PERIODS.find((x) => x.id === period)!;
  const start = useMemo(() => bucketStart(period), [period, events]); // eslint-disable-line react-hooks/exhaustive-deps

  const stations = useMemo(() => {
    const m = new Map<string, string>();
    events.forEach((e) => m.set(e.cameraId, e.cameraName));
    return Array.from(m.entries()).sort((a, b) => a[1].localeCompare(b[1], "vi"));
  }, [events]);

  const scoped = useMemo(
    () =>
      events.filter(
        (e) => (species === "all" || speciesOf(e.dominantSpecies).key === species) && (station === "all" || e.cameraId === station)
      ),
    [events, species, station]
  );

  const current = useMemo(() => scoped.filter((e) => new Date(e.timestamp).getTime() >= start), [scoped, start]);
  const previous = useMemo(() => {
    const from = start - p.buckets * p.size;
    return scoped.filter((e) => {
      const t = new Date(e.timestamp).getTime();
      return t >= from && t < start;
    });
  }, [scoped, start, p]);

  // Chuỗi thời gian cho biểu đồ chính
  const series = useMemo(() => {
    const rows = Array.from({ length: p.buckets }, (_, i) => ({ t: start + i * p.size, list: [] as HistoryEvent[] }));
    current.forEach((e) => {
      const i = Math.floor((new Date(e.timestamp).getTime() - start) / p.size);
      if (rows[i]) rows[i].list.push(e);
    });
    return rows.map((r) => ({ t: r.t, v: measure(r.list, metric) }));
  }, [current, start, p, metric]);

  const bySpecies = useMemo(
    () =>
      SPECIES.map((sp) => ({ sp, n: current.filter((e) => speciesOf(e.dominantSpecies).key === sp.key).length }))
        .filter((x) => x.n > 0)
        .sort((a, b) => b.n - a.n),
    [current]
  );

  const byHour = useMemo(() => {
    const h = Array.from({ length: 24 }, () => ({ threats: 0, other: 0 }));
    current.forEach((e) => {
      const r = h[new Date(e.timestamp).getHours()];
      if (isThreat(e)) r.threats++;
      else r.other++;
    });
    return h;
  }, [current]);

  const byStation = useMemo(() => {
    const m = new Map<string, { name: string; threats: number; total: number }>();
    current.forEach((e) => {
      const r = m.get(e.cameraId) || { name: e.cameraName, threats: 0, total: 0 };
      r.total++;
      if (isThreat(e)) r.threats++;
      m.set(e.cameraId, r);
    });
    return Array.from(m.entries())
      .map(([id, r]) => ({ id, ...r }))
      .sort((a, b) => b.threats - a.threats || b.total - a.total);
  }, [current]);

  const selected = selectedId ? events.find((e) => e.id === selectedId) || null : null;
  const openEvent = (id: string | null) => {
    const sp = new URLSearchParams(params.toString());
    if (id) sp.set("id", id);
    else sp.delete("id");
    router.replace(`/analytics${sp.toString() ? `?${sp}` : ""}`, { scroll: false });
  };

  const filtered = species !== "all" || station !== "all";
  const m = METRICS.find((x) => x.id === metric)!;

  return (
    <>
      {/* ─── Đầu trang ─── */}
      <div className="border-b border-border bg-[#FAFAF8]">
        <div className="container-site py-10 lg:py-12">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="eyebrow">Phân tích</p>
              <h1 className="mt-3 text-3xl sm:text-4xl">Ong bắp cày đến khi nào, ở đâu</h1>
              <p className="mt-3 max-w-xl text-muted-foreground">Mọi con số tính trực tiếp từ nhật ký của các trạm và tự cập nhật khi có cảnh báo mới.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select value={species} onChange={(e) => setSpecies(e.target.value)} className={selectCls} aria-label="Lọc theo loài">
                <option value="all">Mọi loài</option>
                {SPECIES.map((sp) => (
                  <option key={sp.key} value={sp.key}>
                    {sp.name}
                  </option>
                ))}
              </select>
              <select value={station} onChange={(e) => setStation(e.target.value)} className={selectCls} aria-label="Lọc theo trạm">
                <option value="all">Mọi trạm</option>
                {stations.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <div className="flex h-9 rounded-lg border border-border bg-background p-0.5">
                {PERIODS.map((x) => (
                  <button
                    key={x.id}
                    onClick={() => setPeriod(x.id)}
                    className={cn(
                      "rounded-md px-3 text-sm transition-colors",
                      period === x.id ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {x.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {filtered && (
            <p className="mt-4 text-sm text-muted-foreground">
              Đang lọc{species !== "all" && <> theo <span className="font-medium text-foreground">{speciesOf(species).name}</span></>}
              {station !== "all" && <> tại <span className="font-medium text-foreground">{stations.find(([id]) => id === station)?.[1] || station}</span></>}.{" "}
              <button onClick={() => { setSpecies("all"); setStation("all"); }} className="link-underline text-foreground">
                Bỏ lọc
              </button>
            </p>
          )}
        </div>
      </div>

      <div className="container-site py-10">
        {error && <p className="mb-6 rounded-lg bg-[#FEF0EE] px-4 py-3 text-sm text-[#B42318]">{error}</p>}

        {/* ─── Biểu đồ 1: theo thời gian, chọn chỉ số ở trên ─── */}
        <Reveal className="overflow-hidden rounded-2xl border border-border bg-background">
          <div className="grid grid-cols-2 border-b border-border lg:grid-cols-4">
            {METRICS.map((x, i) => {
              const now = measure(current, x.id);
              const before = measure(previous, x.id);
              const diff = now - before;
              const on = metric === x.id;
              return (
                <button
                  key={x.id}
                  onClick={() => setMetric(x.id)}
                  className={cn(
                    "relative px-5 py-4 text-left transition-colors sm:px-6 sm:py-5",
                    i % 2 === 1 && "border-l border-border",
                    i >= 2 && "border-t border-border lg:border-t-0",
                    i === 2 && "lg:border-l",
                    on ? "bg-background" : "bg-[#FAFAF8] hover:bg-background"
                  )}
                >
                  {on && <span className="absolute inset-x-0 top-0 h-[3px]" style={{ backgroundColor: x.color }} />}
                  <p className={cn("text-sm", on ? "font-medium text-foreground" : "text-muted-foreground")}>{x.label}</p>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <span className="text-3xl font-semibold tabular-nums">{loaded ? now : "–"}</span>
                    {loaded && diff !== 0 && (
                      <span
                        className={cn("inline-flex items-center text-sm tabular-nums", diff > 0 === !!x.bad ? "text-[#B42318]" : "text-[#18794E]")}
                        title={`So với ${p.label} liền trước: ${before}`}
                      >
                        {diff > 0 ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
                        {Math.abs(diff)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="p-5 sm:p-6">
            <AreaChart data={series} color={m.color} label={m.label} period={period} />
          </div>
        </Reveal>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {/* ─── Biểu đồ 2: theo loài ─── */}
          <Reveal className="rounded-2xl border border-border p-5 sm:p-6">
            <CardHead title="Loài được ghi nhận" sub={`Trong ${p.label} qua. Bấm để lọc cả trang.`} />
            {bySpecies.length === 0 ? (
              <Empty loaded={loaded} />
            ) : (
              <ul className="mt-5 space-y-1">
                {bySpecies.map(({ sp, n }) => (
                  <li key={sp.key}>
                    <button
                      onClick={() => setSpecies(species === sp.key ? "all" : sp.key)}
                      className="group relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-lg px-3 py-2.5 text-left text-sm"
                    >
                      <span
                        className="absolute inset-y-0 left-0 rounded-lg transition-[width] duration-700"
                        style={{ width: `${(n / bySpecies[0].n) * 100}%`, backgroundColor: LEVELS[sp.level].bg }}
                      />
                      <span className="relative flex min-w-0 items-center gap-2.5">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: LEVELS[sp.level].color }} />
                        <span className={cn("truncate group-hover:underline", species === sp.key && "font-semibold")}>{sp.name}</span>
                      </span>
                      <span className="relative tabular-nums font-medium">{n}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Reveal>

          {/* ─── Biểu đồ 3: theo giờ ─── */}
          <Reveal className="rounded-2xl border border-border p-5 sm:p-6" delay={100}>
            <CardHead title="Giờ trong ngày" sub="Cột đỏ là lần có ong bắp cày, cột xám là loài khác." />
            <HourChart rows={byHour} />
          </Reveal>
        </div>

        {/* ─── Biểu đồ 4: theo trạm ─── */}
        <Reveal className="mt-6 rounded-2xl border border-border p-5 sm:p-6">
          <CardHead title="Theo trạm" sub="Số lần có ong bắp cày trên tổng số lần ghi nhận ở mỗi trạm. Bấm để lọc." />
          {byStation.length === 0 ? (
            <Empty loaded={loaded} />
          ) : (
            <ul className="mt-5 grid gap-x-12 gap-y-4 md:grid-cols-2">
              {byStation.map((s) => {
                const max = Math.max(...byStation.map((x) => x.total));
                const n = splitStationName(s.name);
                return (
                  <li key={s.id}>
                    <button onClick={() => setStation(station === s.id ? "all" : s.id)} className="group w-full text-left">
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate group-hover:underline">
                          <span className="text-muted-foreground">{n.code ? `${n.code} · ` : ""}</span>
                          {n.title}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          <span className="font-semibold text-[#B42318]">{s.threats}</span>
                          <span className="text-muted-foreground"> / {s.total}</span>
                        </span>
                      </div>
                      <div className="mt-2 flex h-2.5 gap-[2px]">
                        {s.threats > 0 && <div className="rounded-full bg-[#B42318] transition-[width] duration-700" style={{ width: `${(s.threats / max) * 100}%` }} />}
                        {s.total - s.threats > 0 && (
                          <div className="rounded-full bg-[#D6D3CC] transition-[width] duration-700" style={{ width: `${((s.total - s.threats) / max) * 100}%` }} />
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Reveal>

        {/* ─── Gần đây ─── */}
        <section className="mt-14">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl">Lần ghi nhận gần đây</h2>
              <p className="mt-1 text-muted-foreground">{loaded ? `${current.length} lần trong ${p.label} qua. Bấm một dòng để xem ảnh.` : "Đang tải…"}</p>
            </div>
            <Link href="/live-detection" className="hidden items-center gap-1.5 text-sm font-medium hover:underline sm:inline-flex">
              Mở phòng giám sát <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {current.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-border py-12 text-center text-muted-foreground">
              {loaded ? "Không có lần ghi nhận nào trong khoảng này. Thử chọn khoảng thời gian dài hơn." : "Đang tải…"}
            </div>
          ) : (
            <div className="mt-6 overflow-hidden rounded-2xl border border-border">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#FAFAF8] text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Loài</th>
                    <th className="hidden px-4 py-3 font-medium md:table-cell">Trạm</th>
                    <th className="hidden px-4 py-3 font-medium sm:table-cell">Thời điểm</th>
                    <th className="px-4 py-3 text-right font-medium">Mức độ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {current.slice(0, limit).map((ev) => {
                    const sp = speciesOf(ev.dominantSpecies);
                    return (
                      <tr key={ev.id} onClick={() => openEvent(ev.id)} className="cursor-pointer transition-colors hover:bg-[#FAFAF8]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={eventImage(ev)} onError={(e) => (e.currentTarget.src = sp.image)} alt="" className="h-10 w-14 shrink-0 rounded-md object-cover" loading="lazy" />
                            <div className="min-w-0">
                              <p className="truncate font-medium">{sp.name}</p>
                              <p className="text-xs text-muted-foreground sm:hidden">{timeAgo(ev.timestamp)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">{ev.cameraName}</td>
                        <td className="hidden whitespace-nowrap px-4 py-3 tabular-nums text-muted-foreground sm:table-cell">{formatDateTime(ev.timestamp)}</td>
                        <td className="px-4 py-3 text-right">
                          <LevelBadge level={eventLevel(ev)} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {current.length > limit && (
                <button onClick={() => setLimit((l) => l + 20)} className="w-full border-t border-border py-3 text-sm font-medium hover:bg-[#FAFAF8]">
                  Xem thêm ({current.length - limit})
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      <Modal open={!!selected} title="Chi tiết lần phát hiện" onClose={() => openEvent(null)} size="lg">
        {selected && <EventDetail ev={selected} />}
      </Modal>
    </>
  );
}

function CardHead({ title, sub }: { title: string; sub: string }) {
  return (
    <div>
      <h2 className="text-base">{title}</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">{sub}</p>
    </div>
  );
}

function Empty({ loaded }: { loaded: boolean }) {
  return <p className="py-12 text-center text-sm text-muted-foreground">{loaded ? "Chưa có dữ liệu trong khoảng này." : "Đang tải…"}</p>;
}

function niceMax(n: number) {
  if (n <= 4) return 4;
  const pow = Math.pow(10, Math.floor(Math.log10(n)));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((s) => n / s <= 4) || pow * 10;
  return Math.ceil(n / step) * step;
}

/* Biểu đồ diện tích: một chuỗi, có đường dọc và ô số khi rê chuột */
function AreaChart({ data, color, label, period }: { data: { t: number; v: number }[]; color: string; label: string; period: Period }) {
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  const W = 1000;
  const H = 260;
  const max = niceMax(Math.max(1, ...data.map((d) => d.v)));
  const x = (i: number) => (data.length === 1 ? W / 2 : (i / (data.length - 1)) * W);
  const y = (v: number) => H - (v / max) * H;

  // Đường cong mượt (monotone đơn giản)
  const path = data
    .map((d, i) => {
      if (i === 0) return `M ${x(0)} ${y(d.v)}`;
      const px = x(i - 1);
      const cx = (px + x(i)) / 2;
      return `C ${cx} ${y(data[i - 1].v)}, ${cx} ${y(d.v)}, ${x(i)} ${y(d.v)}`;
    })
    .join(" ");
  const area = `${path} L ${W} ${H} L 0 ${H} Z`;
  const fmtTick = (t: number) =>
    period === "24h" ? `${new Date(t).getHours()}h` : new Date(t).toLocaleDateString("vi-VN", { day: "numeric", month: "numeric" });
  const fmtFull = (t: number) =>
    period === "24h"
      ? `${new Date(t).toLocaleDateString("vi-VN", { weekday: "long" })}, ${new Date(t).getHours()}h–${new Date(t).getHours() + 1}h`
      : new Date(t).toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "numeric" });
  const every = period === "24h" ? 4 : period === "7d" ? 1 : 5;
  const gid = `g-${color.replace("#", "")}`;

  const onMove = (e: React.MouseEvent) => {
    const r = box.current!.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) / r.width) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };

  return (
    <div>
      <div className="relative pl-9">
        {[0, 0.25, 0.5, 0.75, 1].map((k) => (
          <div key={k} className="pointer-events-none absolute left-9 right-0 border-t border-dashed border-[#ECEAE5]" style={{ top: `${(1 - k) * 100}%` }}>
            <span className="absolute -left-9 -top-2 w-7 text-right text-[11px] tabular-nums text-muted-foreground">{max * k}</span>
          </div>
        ))}
        <div ref={box} className="relative h-64" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            <defs>
              <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.22" />
                <stop offset="100%" stopColor={color} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={area} fill={`url(#${gid})`} className="transition-all duration-500" />
            <path d={path} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" className="transition-all duration-500" />
          </svg>
          {hover != null && (
            <>
              <div className="pointer-events-none absolute inset-y-0 w-px bg-[#1B1A17]/20" style={{ left: `${(x(hover) / W) * 100}%` }} />
              <div
                className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
                style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(data[hover].v) / H) * 100}%`, backgroundColor: color }}
              />
              <div
                className={cn(
                  "pointer-events-none absolute top-0 z-10 rounded-lg bg-[#1B1A17] px-3 py-2 text-xs text-white shadow-lg",
                  hover > data.length * 0.6 ? "-translate-x-[calc(100%+12px)]" : "translate-x-3"
                )}
                style={{ left: `${(x(hover) / W) * 100}%` }}
              >
                <p className="whitespace-nowrap text-[#C9C6BF]">{fmtFull(data[hover].t)}</p>
                <p className="mt-0.5 whitespace-nowrap font-medium">
                  {label}: <span className="tabular-nums">{data[hover].v}</span>
                </p>
              </div>
            </>
          )}
        </div>
      </div>
      <div className="relative mt-2 h-4 pl-9">
        <div className="relative h-full">
          {data.map((d, i) =>
            i % every === 0 || i === data.length - 1 ? (
              <span
                key={i}
                className="absolute -translate-x-1/2 whitespace-nowrap text-[11px] tabular-nums text-muted-foreground"
                style={{ left: `${(x(i) / W) * 100}%` }}
              >
                {fmtTick(d.t)}
              </span>
            ) : null
          )}
        </div>
      </div>
    </div>
  );
}

/* Cột theo giờ: hai phần xếp chồng */
function HourChart({ rows }: { rows: { threats: number; other: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(1, ...rows.map((r) => r.threats + r.other)));
  const peak = rows.reduce((b, r, i) => (r.threats > rows[b].threats ? i : b), 0);
  return (
    <div className="mt-5">
      <div className="relative flex h-48 items-end gap-[3px]" onMouseLeave={() => setHover(null)}>
        {[0.5, 1].map((k) => (
          <div key={k} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#ECEAE5]" style={{ bottom: `${k * 100}%` }} />
        ))}
        {rows.map((r, h) => {
          const total = r.threats + r.other;
          return (
            <div key={h} className="relative flex h-full flex-1 items-end" onMouseEnter={() => setHover(h)}>
              <div
                className={cn("flex w-full flex-col-reverse gap-[2px] transition-opacity", hover != null && hover !== h && "opacity-40")}
                style={{ height: total ? `${(total / max) * 100}%` : "2px" }}
              >
                {total === 0 && <div className="h-[2px] w-full rounded-full bg-[#ECEAE5]" />}
                {r.threats > 0 && <div className="w-full rounded-b-[2px] bg-[#B42318]" style={{ flexGrow: r.threats }} />}
                {r.other > 0 && <div className="w-full rounded-t-[3px] bg-[#D6D3CC]" style={{ flexGrow: r.other }} />}
              </div>
              {hover === h && (
                <div
                  className={cn(
                    "pointer-events-none absolute bottom-full z-10 mb-2 w-max rounded-lg bg-[#1B1A17] px-3 py-2 text-xs text-white shadow-lg",
                    h > 16 ? "right-0" : h < 7 ? "left-0" : "left-1/2 -translate-x-1/2"
                  )}
                >
                  <p className="font-medium">
                    {h}h–{h + 1}h
                  </p>
                  <p className="mt-0.5 tabular-nums">Ong bắp cày: {r.threats}</p>
                  <p className="tabular-nums">Loài khác: {r.other}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[11px] tabular-nums text-muted-foreground">
        <span>0h</span>
        <span>6h</span>
        <span>12h</span>
        <span>18h</span>
        <span>23h</span>
      </div>
      {rows.some((r) => r.threats) && (
        <p className="mt-4 rounded-lg bg-[#FEF0EE] px-3 py-2 text-sm text-[#B42318]">
          Ong bắp cày đến nhiều nhất trong khung {peak}h–{peak + 1}h.
        </p>
      )}
    </div>
  );
}

function EventDetail({ ev }: { ev: HistoryEvent }) {
  const sp = speciesOf(ev.dominantSpecies);
  const level = eventLevel(ev);
  return (
    <div className="grid gap-6 md:grid-cols-[1.3fr_1fr]">
      <div className="self-start overflow-hidden rounded-xl bg-[#111110]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={eventImage(ev)}
          onError={(e) => (e.currentTarget.src = sp.image)}
          alt={`Ảnh nhận diện ${sp.name}`}
          className="max-h-[460px] w-full object-contain"
        />
      </div>
      <div>
        <LevelBadge level={level} />
        <h3 className="mt-3 text-2xl">{sp.name}</h3>
        {sp.scientific && <p className="italic text-muted-foreground">{sp.scientific}</p>}

        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-y border-border py-4 text-sm">
          <div>
            <dt className="text-muted-foreground">Trạm</dt>
            <dd className="font-medium">{ev.cameraName}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Lúc</dt>
            <dd className="font-medium">{formatDateTime(ev.timestamp)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Nguồn ảnh</dt>
            <dd className="font-medium">{SOURCE_LABEL[ev.source] || ev.source}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Số con</dt>
            <dd className="font-medium">{ev.count}</dd>
          </div>
          {ev.temperature != null && (
            <div>
              <dt className="text-muted-foreground">Nhiệt độ, độ ẩm</dt>
              <dd className="font-medium">
                {ev.temperature}°C{ev.humidity != null ? `, ${ev.humidity}%` : ""}
              </dd>
            </div>
          )}
        </dl>

        <p className="mt-4 text-sm font-medium">Mô hình thấy</p>
        <ul className="mt-2 space-y-1.5 text-sm">
          {ev.detections.map((d, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span>{speciesOf(d.species).name}</span>
              <span className="tabular-nums text-muted-foreground">{Math.round(d.confidence)}%</span>
            </li>
          ))}
        </ul>

        {sp.todo && level !== "good" && (
          <div className="mt-5 rounded-lg bg-secondary px-4 py-3 text-sm">
            <p className="font-medium">Nên làm</p>
            <p className="mt-0.5 text-muted-foreground">{sp.todo}</p>
          </div>
        )}
        <Link href={`/live-detection?station=${ev.cameraId}`} className="mt-5 inline-block text-sm link-underline">
          Xem camera của trạm này
        </Link>
      </div>
    </div>
  );
}



export default function AnalyticsPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <Suspense fallback={<p className="py-20 text-center text-muted-foreground">Đang tải…</p>}>
        <AnalyticsContent />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
