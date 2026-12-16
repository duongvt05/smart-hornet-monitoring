"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, BellRing, Camera, ChevronDown, Pause, Play, ScanSearch } from "lucide-react";
import SiteHeader from "@/components/site/site-header";
import { CountUp, Parallax, Reveal } from "@/components/site/motion";
import SiteFooter from "@/components/site/site-footer";
import { LevelBadge, SectionHeading } from "@/components/site/ui";
import { useNotifications } from "@/lib/hooks/use-notifications";
import {
  HistoryEvent,
  ModelInfo,
  LEVELS,
  SPECIES,
  Station,
  eventImage,
  eventLevel,
  fetchHistory,
  fetchModelInfo,
  fetchStations,
  isThreat,
  pct,
  speciesOf,
  splitStationName,
  timeAgo,
} from "@/lib/hornet";
import { cn } from "@/lib/utils";

export default function HomePage() {
  const { notifications, liveStatus } = useNotifications();
  const [events, setEvents] = useState<HistoryEvent[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [model, setModel] = useState<ModelInfo | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const [h, s, m] = await Promise.allSettled([fetchHistory(500), fetchStations(), fetchModelInfo()]);
    if (h.status === "fulfilled") setEvents(h.value);
    if (s.status === "fulfilled") setStations(s.value);
    if (m.status === "fulfilled") setModel(m.value);
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Có cảnh báo mới từ máy chủ thì tải lại số liệu
  useEffect(() => {
    if (notifications.length) load();
  }, [notifications.length, load]);

  const since = Date.now() - 24 * 3600 * 1000;
  const last24 = events.filter((e) => new Date(e.timestamp).getTime() >= since);
  const threats24 = last24.filter(isThreat);
  const stationsHit = new Set(threats24.map((e) => e.cameraId)).size;
  const latest = events.find(isThreat) || events[0];
  const recent = events.slice(0, 4);

  const countBySpecies = useMemo(() => {
    const m = new Map<string, number>();
    events.forEach((e) => {
      const k = speciesOf(e.dominantSpecies).key;
      m.set(k, (m.get(k) || 0) + 1);
    });
    return m;
  }, [events]);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader overlay />

      {/* ─── Mở đầu: video toàn màn hình ─── */}
      <HeroVideo>
        <div className="container-site relative flex min-h-[100svh] flex-col justify-end pb-10 pt-28 text-white sm:pb-14">
          <div className="max-w-3xl">
            <p className="hero-in inline-flex items-center gap-2.5 rounded-full border border-[rgba(255,255,255,0.25)] bg-[rgba(0,0,0,0.25)] px-3.5 py-1.5 text-sm backdrop-blur-md" style={{ ["--d" as string]: "100ms" }}>
              <span className="relative flex h-2 w-2">
                <span className={cn("absolute inset-0 rounded-full", liveStatus === "open" ? "live-ping bg-[#3DDC84]" : "bg-[#F0B43A]")} />
                <span className={cn("relative h-2 w-2 rounded-full", liveStatus === "open" ? "bg-[#3DDC84]" : "bg-[#F0B43A]")} />
              </span>
              {loaded && stations.length ? `Đang canh ${stations.length} trạm quanh trại ong` : "Trạm canh vườn ong"}
            </p>

            <h1 className="mt-6 text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-6xl lg:text-7xl">
              {["Phát", "hiện", "ong", "bắp", "cày"].map((w, i) => (
                <span key={i} className="hero-word hero-in" style={{ ["--d" as string]: `${250 + i * 90}ms` }}>
                  {w}{" "}
                </span>
              ))}
              <br />
              {["ngay", "tại", "cửa", "tổ"].map((w, i) => (
                <span key={i} className="hero-word hero-in text-[#F0B43A]" style={{ ["--d" as string]: `${700 + i * 90}ms` }}>
                  {w}{" "}
                </span>
              ))}
            </h1>

            <p className="hero-in mt-6 max-w-xl text-lg leading-relaxed text-[rgba(255,255,255,0.82)] sm:text-xl" style={{ ["--d" as string]: "1100ms" }}>
              Camera gửi hình về máy chủ, YOLOv8 nhận ra từng con ong và báo về điện thoại người nuôi ong ngay khi thấy loài
              nguy hiểm.
            </p>

            <div className="hero-in mt-8 flex flex-wrap gap-3" style={{ ["--d" as string]: "1300ms" }}>
              <Link href="/live-detection" className="btn group bg-[#E8A317] px-6 py-3.5 text-[15px] text-[#1B1A17] hover:bg-[#F0B43A]">
                Xem camera các trạm
                <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                href="/live-detection?tab=upload"
                className="btn border border-[rgba(255,255,255,0.35)] bg-[rgba(255,255,255,0.08)] px-6 py-3.5 text-[15px] text-white backdrop-blur-md hover:bg-[rgba(255,255,255,0.18)]"
              >
                Thử với ảnh của bạn
              </Link>
            </div>
          </div>

          {/* Dải số liệu */}
          <dl
            className="hero-in mt-12 grid grid-cols-2 overflow-hidden rounded-2xl border border-[rgba(255,255,255,0.18)] bg-[rgba(17,17,16,0.35)] backdrop-blur-md sm:mt-16 lg:grid-cols-4"
            style={{ ["--d" as string]: "1500ms" }}
          >
            {[
              { label: "Trạm camera", node: <CountUp value={loaded ? stations.length : null} /> },
              { label: "Loài nhận ra", node: <CountUp value={model?.classCount ?? 7} /> },
              {
                label: "Độ chính xác (mAP50)",
                node: <CountUp value={model?.metrics?.mAP50 != null ? model.metrics.mAP50 * 100 : null} decimals={1} suffix="%" />,
              },
              {
                label: "Ong bắp cày trong 24 giờ",
                node: <CountUp value={loaded ? threats24.length : null} className={threats24.length ? "text-[#FF8A7A]" : undefined} />,
              },
            ].map((s, i) => (
              <div
                key={s.label}
                className={cn(
                  "px-5 py-4 sm:px-6 sm:py-5",
                  i % 2 === 1 && "border-l border-[rgba(255,255,255,0.14)]",
                  i >= 2 && "border-t border-[rgba(255,255,255,0.14)] lg:border-t-0",
                  i === 2 && "lg:border-l"
                )}
              >
                <dd className="text-3xl font-semibold sm:text-4xl">{s.node}</dd>
                <dt className="mt-1 text-sm text-[rgba(255,255,255,0.7)]">{s.label}</dt>
              </div>
            ))}
          </dl>

          <a
            href="#hom-nay"
            className="hero-in mx-auto mt-8 hidden flex-col items-center gap-1 text-xs text-[rgba(255,255,255,0.7)] hover:text-white sm:flex"
            style={{ ["--d" as string]: "1800ms" }}
          >
            Cuộn xuống
            <ChevronDown className="scroll-cue h-4 w-4" />
          </a>
        </div>
      </HeroVideo>

      {/* ─── Hôm nay ở trại ong ─── */}
      <section id="hom-nay" className="scroll-mt-16 overflow-x-clip py-16 lg:py-24">
        <div className="container-site grid items-center gap-12 lg:grid-cols-[1fr_1.05fr]">
          <Reveal from="left">
            <p className="eyebrow">Cập nhật trực tiếp</p>
            <h2 className="mt-3 text-3xl leading-tight sm:text-4xl">Hôm nay ở trại ong</h2>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-muted-foreground">
              Số liệu dưới đây lấy thẳng từ nhật ký của các trạm và tự làm mới mỗi khi có cảnh báo mới.
            </p>
            <ul className="mt-8 space-y-4">
              {[
                { t: "Mỗi lần phát hiện đều có ảnh", d: "Ảnh được vẽ khung quanh từng con ong để người nuôi ong tự kiểm tra." },
                { t: "Không báo nhầm ong có lợi", d: "Ong mật và ong ruồi được ghi nhận nhưng không gửi cảnh báo." },
                { t: "Báo thẳng về điện thoại", d: "Tin nhắn Telegram kèm ảnh, tên loài, trạm và việc nên làm." },
              ].map((f, i) => (
                <Reveal key={f.t} as="li" delay={150 + i * 120} className="flex gap-4">
                  <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FDF3DC] text-xs font-semibold text-[#8A5A00]">
                    ✓
                  </span>
                  <span>
                    <span className="block font-medium">{f.t}</span>
                    <span className="block text-muted-foreground">{f.d}</span>
                  </span>
                </Reveal>
              ))}
            </ul>
          </Reveal>

          {/* Tình hình thật trong 24 giờ */}
          <Reveal from="right" delay={120}>
            <div className="card-plain overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.04),0_24px_48px_-20px_rgba(0,0,0,0.22)]">
              <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
                <p className="text-sm font-medium">24 giờ qua</p>
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="relative flex h-2 w-2">
                    {liveStatus === "open" && <span className="live-ping absolute inset-0 rounded-full bg-[#18794E]" />}
                    <span
                      className={cn(
                        "relative h-2 w-2 rounded-full",
                        liveStatus === "open" ? "bg-[#18794E]" : liveStatus === "connecting" ? "bg-[#B54708]" : "bg-[#9C9890]"
                      )}
                    />
                  </span>
                  {liveStatus === "open" ? "Đang cập nhật" : liveStatus === "connecting" ? "Đang kết nối" : "Mất kết nối"}
                </span>
              </div>
              <div className="grid grid-cols-2 border-b border-border">
                <div className="px-5 py-4">
                  <p className="text-3xl font-semibold" style={{ color: threats24.length ? "#B42318" : undefined }}>
                    <CountUp value={loaded ? threats24.length : null} />
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">lần thấy ong bắp cày</p>
                </div>
                <div className="border-l border-border px-5 py-4">
                  <p className="text-3xl font-semibold tabular-nums">{loaded ? `${stationsHit}/${stations.length}` : "–"}</p>
                  <p className="mt-1 text-sm text-muted-foreground">trạm bị ghé</p>
                </div>
              </div>
              {latest ? (
                <Link href="/analytics" className="group block">
                  <div className="aspect-[16/10] overflow-hidden bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={eventImage(latest)}
                      onError={(e) => (e.currentTarget.src = speciesOf(latest.dominantSpecies).image)}
                      alt={`Ảnh phát hiện ${speciesOf(latest.dominantSpecies).name}`}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]"
                    />
                  </div>
                  <div className="flex items-start justify-between gap-3 px-5 py-4">
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">Lần gần nhất · {timeAgo(latest.timestamp)}</p>
                      <p className="mt-1 truncate font-medium">{speciesOf(latest.dominantSpecies).name}</p>
                      <p className="truncate text-sm text-muted-foreground">{latest.cameraName}</p>
                    </div>
                    <LevelBadge level={eventLevel(latest)} />
                  </div>
                </Link>
              ) : (
                <div className="px-5 py-10 text-center text-sm text-muted-foreground">
                  {loaded ? "Chưa có lần phát hiện nào." : "Đang tải…"}
                </div>
              )}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ─── Dải tên loài chạy ngang ─── */}
      <div className="marquee overflow-hidden border-y border-[#2A2925] bg-[#1B1A17] py-4 text-[#E8E6E1]">
        <div className="marquee-track flex w-max">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 items-center" aria-hidden={copy === 1}>
              {SPECIES.map((sp) => (
                <Link key={sp.key} href={`#${sp.key}`} className="flex items-center gap-4 px-6 text-lg hover:text-[#F0B43A]">
                  <span className="h-2.5 w-2.5 rotate-45 rounded-[2px]" style={{ backgroundColor: sp.level === "low" ? "#A8A49C" : sp.level === "good" ? "#3FB37A" : LEVELS[sp.level].color }} />
                  <span className="whitespace-nowrap">{sp.name}</span>
                  <span className="whitespace-nowrap text-sm italic text-[#8F8B83]">{sp.scientific}</span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ─── Cách hoạt động ─── */}
      <section id="cach-hoat-dong" className="scroll-mt-20 py-16 lg:py-24">
        <div className="container-site">
          <Reveal>
            <SectionHeading
              title="Cách hệ thống hoạt động"
              lead="Ba bước, từ lúc ong bắp cày bay tới cửa tổ đến lúc người nuôi ong nhận được tin."
            />
          </Reveal>
          <Reveal as="ol" from="fade" className="relative mt-12 grid gap-5 md:grid-cols-3">
            <span className="step-line absolute left-[16%] right-[16%] top-[44px] hidden h-px bg-[#E8A317] md:block" aria-hidden />
            {[
              {
                icon: Camera,
                t: "Camera canh cửa tổ",
                d: "Mỗi trạm là một camera IP hoặc một Raspberry Pi hướng vào cửa tổ. Hình ảnh được gửi liên tục về máy chủ.",
              },
              {
                icon: ScanSearch,
                t: "Mô hình nhận diện loài",
                d: "YOLOv8 kiểm tra từng khung hình, khoanh vùng từng con ong và cho biết đó là loài nào, chắc chắn bao nhiêu phần trăm.",
              },
              {
                icon: BellRing,
                t: "Báo cho người nuôi ong",
                d: "Thấy loài nguy hiểm thì ảnh được lưu vào nhật ký, trang quản trị hiện cảnh báo và tin nhắn kèm ảnh được gửi qua Telegram.",
              },
            ].map((s, i) => (
              <Reveal as="li" key={s.t} delay={200 + i * 180} className="lift relative rounded-2xl border border-border bg-background p-6 lg:p-8">
                <div className="flex items-center justify-between">
                  <span className="relative z-[1] flex h-12 w-12 items-center justify-center rounded-xl bg-[#FDF3DC] text-[#8A5A00] ring-8 ring-background">
                    <s.icon className="h-6 w-6" />
                  </span>
                  <span className="text-5xl font-semibold text-[#EFEDE8]">0{i + 1}</span>
                </div>
                <h3 className="mt-6 text-lg">{s.t}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{s.d}</p>
              </Reveal>
            ))}
          </Reveal>
          {model && (
            <Reveal as="p" delay={300} className="mt-6 text-sm text-muted-foreground">
              Kết quả trên tập kiểm tra: mAP50 {pct(model.metrics?.mAP50)}, độ chính xác khi báo {pct(model.metrics?.precision)}, tỉ
              lệ tìm thấy {pct(model.metrics?.recall)}. Mô hình đang dùng nạp lúc{" "}
              {new Date(model.loadedAt).toLocaleString("vi-VN")}.
            </Reveal>
          )}
        </div>
      </section>

      {/* ─── Bảy loài: mỗi loài một hàng, ảnh so le trái phải ─── */}
      <section id="cac-loai" className="scroll-mt-20 overflow-x-clip border-t border-border bg-secondary py-16 lg:py-24">
        <div className="container-site">
          <Reveal>
          <SectionHeading
            title="Bảy loài trạm nhận ra"
            lead="Ba loài nguy hiểm cần xử lý ngay, một loài cần để mắt, một loài ít nguy hiểm và hai loài có lợi mà hệ thống phải không báo nhầm."
            action={
              <Link href="/species" className="btn-secondary">
                So sánh các loài
              </Link>
            }
          />
          </Reveal>

          <div className="mt-12 space-y-6 lg:space-y-10">
            {SPECIES.map((sp, i) => {
              const flip = i % 2 === 1;
              const seen = countBySpecies.get(sp.key) || 0;
              return (
                <Reveal
                  as="article"
                  key={sp.key}
                  id={sp.key}
                  from={flip ? "right" : "left"}
                  className="group grid scroll-mt-24 items-center gap-6 overflow-hidden rounded-2xl border border-border bg-background transition-shadow duration-500 hover:shadow-[0_30px_60px_-30px_rgba(27,26,23,0.35)] md:grid-cols-2 md:gap-0"
                >
                  <div className={cn("relative aspect-[4/3] overflow-hidden bg-muted md:h-full md:aspect-auto md:min-h-[380px]", flip && "md:order-2")}>
                    <Parallax strength={30}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={sp.image}
                        alt={`${sp.name} (${sp.scientific})`}
                        className="h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.06]"
                        loading="lazy"
                      />
                    </Parallax>
                    <span className="absolute bottom-4 left-4 rounded-full bg-[rgba(17,17,16,0.55)] px-3 py-1 text-xs font-medium tabular-nums text-white backdrop-blur-md">
                      {String(i + 1).padStart(2, "0")} / {String(SPECIES.length).padStart(2, "0")}
                    </span>
                  </div>
                  <div className="px-6 pb-7 md:px-10 md:py-10 lg:px-14">
                    <div className="flex flex-wrap items-center gap-3">
                      <LevelBadge level={sp.level} />
                      <span className="text-sm text-muted-foreground">Dài {sp.size}</span>
                    </div>
                    <h3 className="mt-4 text-2xl lg:text-[28px]">{sp.name}</h3>
                    <p className="mt-1 italic text-muted-foreground">{sp.scientific}</p>
                    <dl className="mt-6 space-y-4 text-[15px] leading-relaxed">
                      <div>
                        <dt className="font-medium">Nhận biết</dt>
                        <dd className="mt-0.5 text-muted-foreground">{sp.look}</dd>
                      </div>
                      <div>
                        <dt className="font-medium">{sp.level === "good" ? "Vai trò" : "Vì sao cần chú ý"}</dt>
                        <dd className="mt-0.5 text-muted-foreground">{sp.why}</dd>
                      </div>
                      <div>
                        <dt className="font-medium">Khi trạm báo</dt>
                        <dd className="mt-0.5 text-muted-foreground">{sp.todo}</dd>
                      </div>
                    </dl>
                    {loaded && (
                      <p className="mt-6 border-t border-border pt-4 text-sm text-muted-foreground">
                        {seen > 0 ? (
                          <>
                            Các trạm đã ghi nhận <span className="font-medium text-foreground">{seen} lần</span>.{" "}
                            <Link href={`/analytics?species=${sp.key}`} className="link-underline">
                              Xem trong nhật ký
                            </Link>
                          </>
                        ) : (
                          "Các trạm chưa ghi nhận loài này."
                        )}
                      </p>
                    )}
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── Mới ghi nhận ─── */}
      <section className="py-16 lg:py-24">
        <div className="container-site">
          <Reveal>
          <SectionHeading
            title="Mới ghi nhận"
            lead="Ảnh chụp từ các trạm, kèm khung nhận diện của mô hình."
            action={
              <Link href="/analytics" className="inline-flex items-center gap-1.5 text-sm font-medium hover:underline">
                Toàn bộ nhật ký <ArrowRight className="h-4 w-4" />
              </Link>
            }
          />
          </Reveal>
          {recent.length === 0 ? (
            <p className="mt-8 rounded-xl border border-dashed border-border px-6 py-10 text-center text-muted-foreground">
              {loaded ? "Các trạm chưa ghi nhận lần nào. Mở trang Camera để các trạm bắt đầu quét." : "Đang tải…"}
            </p>
          ) : (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {recent.map((ev, i) => {
                const sp = speciesOf(ev.dominantSpecies);
                return (
                  <Reveal key={ev.id} delay={i * 110}>
                  <Link href={`/analytics?id=${ev.id}`} className="group block">
                    <div className="lift relative aspect-[4/3] overflow-hidden rounded-xl bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={eventImage(ev)}
                        onError={(e) => (e.currentTarget.src = sp.image)}
                        alt={sp.name}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.08]"
                        loading="lazy"
                      />
                      <LevelBadge level={eventLevel(ev)} className="absolute left-3 top-3 shadow-sm" />
                    </div>
                    <p className="mt-3 font-medium">{sp.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {splitStationName(ev.cameraName).code || ev.cameraName} · {timeAgo(ev.timestamp)}
                    </p>
                  </Link>
                  </Reveal>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ─── Lời mời ─── */}
      <section className="pb-20">
        <div className="container-site">
          <Reveal from="zoom" className="relative flex flex-col gap-6 overflow-hidden rounded-3xl bg-[#1B1A17] px-8 py-12 text-white md:flex-row md:items-center md:justify-between md:px-14 md:py-16">
            <div className="honey-pattern pointer-events-none absolute inset-0" aria-hidden />
            <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(232,163,23,0.35),transparent_70%)]" aria-hidden />
            <div className="relative max-w-xl">
              <h2 className="text-3xl">Bạn đang quản lý trại ong?</h2>
              <p className="mt-2 text-[#C9C6BF]">
                Đăng nhập để thêm trạm camera, nhận cảnh báo qua Telegram và nạp mô hình mới sau khi huấn luyện lại.
              </p>
            </div>
            <Link href="/login" className="btn group relative shrink-0 bg-[#E8A317] px-6 py-3.5 text-[#1B1A17] hover:bg-[#F0B43A]">
              Đăng nhập quản trị
              <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

/* Video nền: "Bees at the entrance of the beehive", Mixkit (giấy phép Mixkit, dùng miễn phí). */
const HERO_VIDEO = "https://assets.mixkit.co/videos/25173/25173-720.mp4";
const HERO_POSTER = "https://assets.mixkit.co/videos/25173/25173-thumb-720-0.jpg";

function HeroVideo({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    // Video có thể đã tải xong trước khi React gắn sự kiện
    if (v.readyState >= 3) setReady(true);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      v.pause();
      setPlaying(false);
    } else {
      v.play().catch(() => setPlaying(false));
    }
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      v.play();
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  return (
    <section className="relative isolate overflow-hidden bg-[#111110]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={HERO_POSTER} alt="" className="hero-video absolute inset-0 -z-20 h-full w-full object-cover" />
      <video
        ref={ref}
        className={cn("hero-video absolute inset-0 -z-20 h-full w-full object-cover transition-opacity duration-1000", ready ? "opacity-100" : "opacity-0")}
        src={HERO_VIDEO}
        poster={HERO_POSTER}
        muted
        loop
        playsInline
        autoPlay
        preload="auto"
        onCanPlay={() => setReady(true)}
        onPlaying={() => setReady(true)}
        aria-hidden
      />
      {/* Lớp phủ để chữ luôn đọc được */}
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(17,17,16,0.55)_0%,rgba(17,17,16,0.15)_35%,rgba(17,17,16,0.55)_70%,rgba(17,17,16,0.92)_100%)]" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(17,17,16,0.65)_0%,rgba(17,17,16,0)_65%)]" />

      {children}

      <button
        onClick={toggle}
        className="absolute bottom-5 right-5 flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(255,255,255,0.3)] bg-[rgba(0,0,0,0.3)] text-white backdrop-blur-md transition-colors hover:bg-[rgba(0,0,0,0.5)] sm:bottom-8 sm:right-8"
        aria-label={playing ? "Tạm dừng video nền" : "Phát video nền"}
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>
    </section>
  );
}
