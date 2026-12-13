"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Radio,
  MapPin,
  Bell,
  BarChart3,
  Cpu,
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
  Camera,
  Sparkles,
  CheckCircle2,
  Activity,
} from "lucide-react";
import PublicNavbar from "@/components/layout/public-navbar";
import { Badge } from "@/components/ui/badge";
import {
  FALLBACK_SPECIES,
  SpeciesInfo,
  SystemOverview,
  fetchSpeciesCatalog,
  fetchSystemOverview,
} from "@/lib/data/species";
import { Detection, getDetections } from "@/lib/data/detections";
import { resolveMediaUrl } from "@/lib/api-config";

export default function SensibeeInspiredHomePage() {
  const [overview, setOverview] = useState<SystemOverview | null>(null);
  const [species, setSpecies] = useState<SpeciesInfo[]>(FALLBACK_SPECIES);
  const [recentSightings, setRecentSightings] = useState<Detection[]>([]);

  useEffect(() => {
    fetchSystemOverview().then(setOverview);
    fetchSpeciesCatalog().then(setSpecies);
    getDetections().then((list) => setRecentSightings(list.slice(0, 8)));
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicNavbar />

      {/* 1. FULL-BLEED IMMERSIVE VIDEO HERO (SENSIBEE + NATURE-TECH STYLE) */}
      <section className="relative min-h-[620px] flex items-center overflow-hidden bg-[#08150F] text-white">
        {/* Looping Background Hornet/Apiary Video */}
        <video
          src={resolveMediaUrl("/api/v1/garden/video/cam4.mp4")}
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 h-full w-full object-cover opacity-45 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07130E]/95 via-[#0B1E16]/80 to-[#07130E]/65" />

        <div className="container relative z-10 mx-auto px-4 lg:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Hero Copy */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-emerald-400/30 bg-emerald-950/60 px-4 py-1.5 text-xs font-mono text-emerald-300 backdrop-blur-sm">
                <span className="h-2 w-2 rounded-full bg-[#2DB370] animate-pulse" />
                AUTOMATED INSECT &amp; HORNET MONITORING FOR THE 21ST CENTURY
              </div>

              <h1 className="font-display text-4xl sm:text-5xl xl:text-6xl font-bold leading-[1.08] tracking-tight">
                Giám sát Côn trùng &amp;{" "}
                <span className="text-[#F3A516]">Nhận diện Ong Bắp Cày</span>{" "}
                Bằng Thị Giác AI Thời Gian Thực
              </h1>

              <p className="max-w-2xl text-base sm:text-lg text-slate-200/90 leading-relaxed">
                Hệ thống trạm camera tự động chụp, khoanh vùng YOLOv8 đa loài và theo dõi đa dạng sinh học 24/7 — phát hiện tức thì{" "}
                <strong className="text-white">Vespa velutina, Vespa mandarinia, Vespa crabro</strong> để bảo vệ đàn ong mật mà không gây hại côn trùng thụ phấn tự nhiên.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  href="/live-detection"
                  className="inline-flex items-center gap-2.5 rounded-xl bg-[#F3A516] px-6 py-3.5 text-sm font-bold text-[#0D1F17] shadow-lg hover:bg-[#f7b334] transition-all"
                >
                  <Radio className="h-4 w-4" />
                  Mở Live Detection (7 Camera AI)
                </Link>
                <Link
                  href="/map"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/20 transition-all"
                >
                  <MapPin className="h-4 w-4 text-[#2DB370]" />
                  Bản đồ Phân bố Loài
                </Link>
                <Link
                  href="/analytics"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/30 px-5 py-3.5 text-sm font-semibold text-slate-200 hover:bg-black/50 transition-all"
                >
                  <BarChart3 className="h-4 w-4 text-[#F3A516]" />
                  Xem Analytics
                </Link>
              </div>

              {/* Biodiversity & Field Telemetry Pulse */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-white/15">
                <div>
                  <p className="font-mono text-[11px] uppercase text-emerald-300/80">Trạm Camera</p>
                  <p className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
                    7 / 7 <span className="text-xs font-mono text-[#2DB370]">ONLINE</span>
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[11px] uppercase text-emerald-300/80">Đa dạng Nhãn AI</p>
                  <p className="font-display text-2xl sm:text-3xl font-bold text-[#F3A516] mt-0.5">
                    {species.length} Loài
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[11px] uppercase text-emerald-300/80">Lượt Ghi Nhận</p>
                  <p className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
                    {overview?.stats?.totalDetections ?? 247}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[11px] uppercase text-emerald-300/80">Độ Trễ Quét</p>
                  <p className="font-display text-2xl sm:text-3xl font-bold text-[#2DB370] mt-0.5">
                    ~49 ms
                  </p>
                </div>
              </div>
            </div>

            {/* Floating Live AI Camera Trap Card (Sensibee / MajeteWatch Preview) */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/20 bg-[#0D1F17]/90 p-4 shadow-2xl backdrop-blur-md space-y-3.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="flex items-center gap-2 text-emerald-300 font-semibold">
                    <span className="h-2 w-2 rounded-full bg-[#E34635] animate-ping" />
                    LIVE STREAM • TRẠM CẦU SÁP KHU B
                  </span>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-[#F3A516]">
                    YOLOv8 Dual-Expert
                  </span>
                </div>

                <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-white/15">
                  <video
                    src={resolveMediaUrl("/api/v1/garden/video/cam3_field.mp4")}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#F3A516] to-transparent ai-scan-beam" />
                  <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 rounded-lg bg-black/75 px-3 py-2 backdrop-blur-sm flex items-center justify-between text-[11px] font-mono">
                    <span className="text-white">32.4°C • 71% RH • Lưới 5.5mm</span>
                    <Link
                      href="/live-detection"
                      className="pointer-events-auto text-[#F3A516] font-semibold hover:underline"
                    >
                      Xem AI quét trực tiếp →
                    </Link>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-white/5 p-2.5 border border-white/10">
                    <p className="text-[10px] font-mono text-slate-400">ONG XÂM LẤN</p>
                    <p className="font-display font-bold text-base text-[#E34635] mt-0.5">5 Loài</p>
                  </div>
                  <div className="rounded-lg bg-white/5 p-2.5 border border-white/10">
                    <p className="text-[10px] font-mono text-slate-400">THỤ PHẤN CÓ LỢI</p>
                    <p className="font-display font-bold text-base text-[#2DB370] mt-0.5">2 Loài</p>
                  </div>
                  <div className="rounded-lg bg-white/5 p-2.5 border border-white/10">
                    <p className="text-[10px] font-mono text-slate-400">PHẢN VỆ ÂM</p>
                    <p className="font-display font-bold text-base text-[#F3A516] mt-0.5">18 kHz</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. TRACEABLE VISUAL PROOF ARCHIVE (SENSIBEE SIGNATURE FEATURE) */}
      <section className="py-14 lg:py-16 border-b border-border bg-card">
        <div className="container mx-auto px-4 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-primary font-semibold">
                TRACEABLE VISUAL EVIDENCE • LUỒNG ẢNH THỰC ĐỊA TỰ ĐỘNG
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                Hình ảnh Các Loài Vừa Được Camera Chụp &amp; Nhận Diện
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                Mọi điểm dữ liệu thống kê đều gắn trực tiếp với bằng chứng hình ảnh thực tế, thời gian, vị trí trạm và độ tin cậy AI.
              </p>
            </div>
            <Link
              href="/alerts"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline shrink-0"
            >
              Mở toàn bộ Sighting Log &amp; Alerts
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentSightings.slice(0, 4).map((item) => (
              <Link
                href="/alerts"
                key={item.id}
                className="group rounded-xl border border-border bg-background overflow-hidden shadow-sm hover:shadow-md hover:border-primary/50 transition-all flex flex-col"
              >
                <div className="relative aspect-[16/10] bg-slate-900 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image}
                    alt={item.commonName}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute top-2.5 left-2.5">
                    <Badge
                      className={
                        item.isBeneficial
                          ? "bg-[#1E8E5A] text-white"
                          : item.severity === "critical"
                          ? "bg-[#E34635] text-white"
                          : "bg-[#F3A516] text-slate-950 font-bold"
                      }
                    >
                      {item.confidence}% AI
                    </Badge>
                  </div>
                </div>
                <div className="p-4 space-y-1.5 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="font-display font-bold text-sm line-clamp-1">
                      {item.commonName}
                    </p>
                    <p className="text-xs italic text-muted-foreground">{item.species}</p>
                  </div>
                  <div className="pt-2 border-t border-border/70 flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                    <span className="truncate max-w-[140px]">{item.cameraName}</span>
                    <span>{new Date(item.timestamp).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. BIODIVERSITY & SPECIES CLASSIFICATION GRID (7 TARGET SPECIES) */}
      <section className="py-14 lg:py-18 border-b border-border">
        <div className="container mx-auto px-4 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-primary font-semibold">
                AUTOMATED TAXONOMIC CLASSIFICATION • YOLOv8 7-SPECIES ENGINE
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                Đa dạng Sinh học &amp; Phân tầng Nguy cơ Tại Vườn Ong
              </h2>
            </div>
            <Link
              href="/about"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              Xem hồ sơ công nghệ &amp; hình thái học 7 loài
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {species.map((sp) => (
              <div
                key={sp.key}
                className="rounded-xl border border-border bg-card p-5 flex flex-col justify-between space-y-3 shadow-sm"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    {sp.isBeneficial ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        Thụ phấn có lợi
                      </span>
                    ) : sp.severity === "critical" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-red-600 dark:text-red-400">
                        <ShieldAlert className="h-3 w-3" />
                        Xâm lấn • Critical
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        Cảnh báo • {sp.risk}
                      </span>
                    )}
                    <span className="font-mono text-[11px] text-muted-foreground">{sp.sizeMm}</span>
                  </div>

                  <div>
                    <h3 className="font-display font-bold text-base leading-snug">
                      {sp.commonName}
                    </h3>
                    <p className="text-xs italic text-muted-foreground">{sp.scientificName}</p>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                    {sp.identification}
                  </p>
                </div>

                <div className="rounded-lg bg-muted/60 px-3 py-2 text-[11px]">
                  <strong className="text-foreground">Hành động:</strong>{" "}
                  <span className="text-muted-foreground">{sp.actionTaken}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. PLATFORM NAVIGATION MODULES (MAJETEWATCH / WILDLIFE INSIGHTS / WILDSENTINEL / FAUNAVISION) */}
      <section className="py-14 lg:py-16 bg-card">
        <div className="container mx-auto px-4 lg:px-8 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="font-mono text-xs uppercase tracking-widest text-primary font-semibold">
              HỆ SINH THÁI GIÁM SÁT TOÀN DIỆN
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">
              Khám phá 5 Phân hệ Chuyên sâu của HornetAI
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              {
                href: "/live-detection",
                title: "Live Detection",
                sub: "Camera lớn trung tâm + cột kết quả YOLOv8 trực tiếp & 7 luồng vườn ong.",
                icon: Radio,
                accent: "text-[#E34635]",
              },
              {
                href: "/map",
                title: "Species Map",
                sub: "Bản đồ GPS vị trí trạm bẫy ảnh, vùng nhiệt Heatmap xâm lấn & lọc theo loài.",
                icon: MapPin,
                accent: "text-[#1E8E5A]",
              },
              {
                href: "/alerts",
                title: "Sighting Alerts",
                sub: "Nhật ký phát hiện thời gian thực kèm ảnh Bounding Box & cảnh báo Telegram.",
                icon: Bell,
                accent: "text-[#F3A516]",
              },
              {
                href: "/analytics",
                title: "Analytics",
                sub: "Biểu đồ mật độ V. velutina, V. crabro, V. mandarinia & thống kê từng Camera.",
                icon: BarChart3,
                accent: "text-sky-500",
              },
              {
                href: "/about",
                title: "About & AI Tech",
                sub: "Kiến trúc trạm Raspberry Pi 4, tập dữ liệu 4.835 ảnh 7 loài & đồng bộ Colab.",
                icon: Cpu,
                accent: "text-purple-500",
              },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <Link
                  key={m.href}
                  href={m.href}
                  className="group rounded-xl border border-border bg-background p-5 hover:border-primary hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2.5">
                    <Icon className={`h-6 w-6 ${m.accent}`} />
                    <h3 className="font-display font-bold text-base group-hover:text-primary transition-colors">
                      {m.title}
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">{m.sub}</p>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-primary flex items-center gap-1">
                    Truy cập <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="mt-auto bg-[#0D1F17] text-slate-300 py-10 border-t border-white/10">
        <div className="container mx-auto px-4 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div>
            <span className="font-display font-bold text-white text-sm">HornetAI</span> — Hệ thống Giám sát Côn trùng, Nhận diện Ong Bắp Cày YOLOv8 &amp; Bảo vệ Đàn Ong Mật.
          </div>
          <div className="flex flex-wrap gap-5 font-mono">
            <Link href="/live-detection" className="hover:text-[#F3A516]">LIVE DETECTION</Link>
            <Link href="/map" className="hover:text-[#F3A516]">MAP</Link>
            <Link href="/alerts" className="hover:text-[#F3A516]">ALERTS</Link>
            <Link href="/analytics" className="hover:text-[#F3A516]">ANALYTICS</Link>
            <Link href="/about" className="hover:text-[#F3A516]">ABOUT</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
