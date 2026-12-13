"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCheck,
  Eye,
  Filter,
  MapPin,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  X,
} from "lucide-react";
import PublicNavbar from "@/components/layout/public-navbar";
import { Detection, getDetections } from "@/lib/data/detections";
import { useNotifications } from "@/lib/hooks/use-notifications";

export default function WildSentinelAlertsPage() {
  const [detections, setDetections] = useState<Detection[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [severityFilter, setSeverityFilter] = useState<"all" | "critical" | "warning" | "safe">("all");
  const [speciesFilter, setSpeciesFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedSighting, setSelectedSighting] = useState<Detection | null>(null);

  const { notifications, markAllAsRead } = useNotifications();
  const unreadNotifications = notifications.filter((n) => !n.read);

  useEffect(() => {
    setLoading(true);
    getDetections()
      .then((list) => setDetections(list))
      .finally(() => setLoading(false));
  }, [notifications.length]);

  const distinctSpecies = useMemo(() => {
    const set = new Set<string>();
    detections.forEach((d) => set.add(d.species));
    return ["ALL", ...Array.from(set)];
  }, [detections]);

  const counts = useMemo(() => {
    let critical = 0;
    let warning = 0;
    let safe = 0;
    for (const d of detections) {
      if (d.isBeneficial || d.species.includes("Apis") || d.species.includes("Bombus")) {
        safe += 1;
      } else if (d.severity === "critical") {
        critical += 1;
      } else {
        warning += 1;
      }
    }
    return { total: detections.length, critical, warning, safe };
  }, [detections]);

  const filteredSightings = useMemo(() => {
    return detections.filter((d) => {
      const isSafe = Boolean(
        d.isBeneficial || d.species.includes("Apis") || d.species.includes("Bombus")
      );
      if (severityFilter === "critical" && (isSafe || d.severity !== "critical")) return false;
      if (severityFilter === "warning" && (isSafe || d.severity === "critical")) return false;
      if (severityFilter === "safe" && !isSafe) return false;

      if (speciesFilter !== "ALL" && d.species !== speciesFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          d.species.toLowerCase().includes(q) ||
          d.commonName.toLowerCase().includes(q) ||
          d.cameraName.toLowerCase().includes(q) ||
          d.actionTaken.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [detections, severityFilter, speciesFilter, searchQuery]);

  const formatTimestamp = (iso: string) => {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleString("vi-VN");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicNavbar />

      {/* WILDSENTINEL-STYLE SURVEILLANCE ALERT HEADER */}
      <section className="border-b border-white/10 bg-[#0B1B13] text-white">
        <div className="container mx-auto px-4 lg:px-8 py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[#FF7A6B]">
              <Bell className="h-3.5 w-3.5 text-[#F3A516]" />
              REAL-TIME AI SURVEILLANCE ALERTS &amp; SIGHTING LOG
            </div>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight">
              Trung Tâm Cảnh Báo Xâm Nhập &amp; Nhật Ký Phát Hiện
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Đồng bộ luồng sự kiện thời gian thực (SSE) từ các trạm camera bẫy ảnh cùng bằng chứng khoanh vùng YOLOv8, mức độ đe dọa và trạng thái kích hoạt sóng âm xua đuổi 18 kHz.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/live-detection"
              className="inline-flex items-center gap-2 rounded-xl bg-[#F3A516] px-4 py-2.5 text-xs font-bold text-[#0D1F17] hover:bg-[#f7b334] transition-colors"
            >
              <Radio className="h-4 w-4" />
              Mở Camera Trực Tiếp
            </Link>
          </div>
        </div>
      </section>

      <main className="container mx-auto px-4 lg:px-8 py-6 lg:py-8 space-y-6 flex-1">
        {/* LIVE UNREAD SSE STREAM BANNER */}
        {unreadNotifications.length > 0 && (
          <div className="rounded-xl border border-[#E34635]/45 bg-[#E34635]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E34635] text-white shrink-0">
                <Bell className="h-4 w-4 animate-bounce" />
              </span>
              <div>
                <p className="font-display text-sm font-bold text-[#E34635]">
                  Có {unreadNotifications.length} cảnh báo thời gian thực mới từ luồng SSE!
                </p>
                <p className="text-xs text-muted-foreground">
                  Mới nhất: {unreadNotifications[0]?.title} — {unreadNotifications[0]?.message}
                </p>
              </div>
            </div>
            <button
              onClick={markAllAsRead}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E34635] px-3.5 py-2 text-xs font-bold text-white hover:opacity-90 shrink-0"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Xác nhận đã xem tất cả
            </button>
          </div>
        )}

        {/* 4 SEVERITY SUMMARY CARDS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            onClick={() => setSeverityFilter("all")}
            className={`rounded-xl border p-4 text-left transition-all ${
              severityFilter === "all"
                ? "border-primary bg-card ring-2 ring-primary/25"
                : "border-border bg-card hover:border-primary/50"
            }`}
          >
            <p className="font-mono text-[11px] uppercase text-muted-foreground">Tổng Lần Phát Hiện</p>
            <p className="font-display text-3xl font-bold mt-1">{counts.total}</p>
            <p className="text-xs text-muted-foreground mt-1">Toàn bộ lịch sử CSDL MySQL</p>
          </button>

          <button
            onClick={() => setSeverityFilter("critical")}
            className={`rounded-xl border p-4 text-left transition-all ${
              severityFilter === "critical"
                ? "border-[#E34635] bg-[#E34635]/5 ring-2 ring-[#E34635]/25"
                : "border-border bg-card hover:border-[#E34635]/50"
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] uppercase text-[#E34635] font-semibold">
                Báo Động Đỏ (Critical)
              </p>
              <ShieldAlert className="h-4 w-4 text-[#E34635]" />
            </div>
            <p className="font-display text-3xl font-bold text-[#E34635] mt-1">{counts.critical}</p>
            <p className="text-xs text-muted-foreground mt-1">V. velutina, mandarinia, tropica</p>
          </button>

          <button
            onClick={() => setSeverityFilter("warning")}
            className={`rounded-xl border p-4 text-left transition-all ${
              severityFilter === "warning"
                ? "border-[#F3A516] bg-[#F3A516]/5 ring-2 ring-[#F3A516]/25"
                : "border-border bg-card hover:border-[#F3A516]/50"
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] uppercase text-[#D9820E] font-semibold">
                Cảnh Báo (Warning)
              </p>
              <AlertTriangle className="h-4 w-4 text-[#F3A516]" />
            </div>
            <p className="font-display text-3xl font-bold text-[#D9820E] mt-1">{counts.warning}</p>
            <p className="text-xs text-muted-foreground mt-1">Vespa crabro &amp; Vespula sp.</p>
          </button>

          <button
            onClick={() => setSeverityFilter("safe")}
            className={`rounded-xl border p-4 text-left transition-all ${
              severityFilter === "safe"
                ? "border-[#2DB370] bg-[#2DB370]/5 ring-2 ring-[#2DB370]/25"
                : "border-border bg-card hover:border-[#2DB370]/50"
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] uppercase text-[#1E8E54] dark:text-[#2DB370] font-semibold">
                Ong Thụ Phấn (Safe)
              </p>
              <ShieldCheck className="h-4 w-4 text-[#2DB370]" />
            </div>
            <p className="font-display text-3xl font-bold text-[#1E8E54] dark:text-[#2DB370] mt-1">
              {counts.safe}
            </p>
            <p className="text-xs text-muted-foreground mt-1">Apis mellifera &amp; Bombus sp.</p>
          </button>
        </div>

        {/* SEARCH & SPECIES FILTER TOOLBAR */}
        <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo loài ong, tên trạm camera, biện pháp xử lý..."
              className="w-full rounded-lg border border-input bg-background pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div className="inline-flex items-center gap-1.5 text-muted-foreground font-semibold">
              <Filter className="h-3.5 w-3.5" />
              <span>Loài:</span>
            </div>
            <select
              value={speciesFilter}
              onChange={(e) => setSpeciesFilter(e.target.value)}
              className="rounded-lg border border-input bg-background px-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {distinctSpecies.map((sp) => (
                <option key={sp} value={sp}>
                  {sp === "ALL" ? "Tất cả các loài" : sp}
                </option>
              ))}
            </select>
            <span className="font-mono text-[11px] text-muted-foreground">
              Hiển thị <strong>{filteredSightings.length}</strong> bản ghi
            </span>
          </div>
        </div>

        {/* SIGHTING LOG LIST */}
        {loading ? (
          <div className="rounded-2xl border border-border bg-card p-12 text-center font-mono text-sm text-muted-foreground">
            Đang tải nhật ký phát hiện và ảnh khoanh vùng YOLOv8 từ máy chủ...
          </div>
        ) : filteredSightings.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-12 text-center space-y-2">
            <p className="font-display text-lg font-bold">Không tìm thấy bản ghi phù hợp bộ lọc</p>
            <p className="text-xs text-muted-foreground">
              Hãy thử chọn lại mức độ cảnh báo hoặc xóa từ khóa tìm kiếm.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredSightings.map((item) => {
              const isSafe = Boolean(
                item.isBeneficial ||
                  item.species.includes("Apis") ||
                  item.species.includes("Bombus")
              );
              const isCritical = !isSafe && item.severity === "critical";

              return (
                <article
                  key={item.id}
                  onClick={() => setSelectedSighting(item)}
                  className="group cursor-pointer rounded-2xl border border-border bg-card overflow-hidden shadow-sm hover:shadow-md hover:border-primary/60 transition-all flex flex-col"
                >
                  {/* Annotated Detection Thumbnail */}
                  <div className="relative aspect-video bg-[#0B1711] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.image}
                      alt={item.species}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      <span
                        className={`rounded-md px-2.5 py-1 font-mono text-[10px] font-bold uppercase shadow ${
                          isSafe
                            ? "bg-[#2DB370] text-[#07180F]"
                            : isCritical
                            ? "bg-[#E34635] text-white"
                            : "bg-[#F3A516] text-[#0D1F17]"
                        }`}
                      >
                        {isSafe ? "SAFE POLLINATOR" : isCritical ? "CRITICAL ALERT" : "WARNING"}
                      </span>
                    </div>
                    <div className="absolute top-2.5 right-2.5 rounded-md bg-black/75 text-white px-2 py-1 font-mono text-[11px] font-bold backdrop-blur-sm">
                      {item.confidence}%
                    </div>
                    <div className="absolute bottom-2 right-2 rounded-md bg-black/70 text-white px-2 py-1 text-[10px] inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Eye className="h-3 w-3" />
                      Xem ảnh gốc
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground font-mono">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3 text-primary shrink-0" />
                          {item.cameraName}
                        </span>
                        <span className="inline-flex items-center gap-1 shrink-0">
                          <Calendar className="h-3 w-3" />
                          {formatTimestamp(item.timestamp)}
                        </span>
                      </div>

                      <h3 className="font-display text-lg font-bold italic">{item.species}</h3>
                      <p className="text-xs text-muted-foreground line-clamp-2">{item.commonName}</p>
                    </div>

                    <div className="pt-2.5 border-t border-border flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground truncate">
                        <Volume2 className="h-3.5 w-3.5 text-[#F3A516] shrink-0" />
                        <span className="truncate">{item.actionTaken}</span>
                      </span>
                      <span className="font-mono text-muted-foreground shrink-0">
                        {item.temperature}°C
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* SIGHTING EVIDENCE REVIEW MODAL */}
      {selectedSighting && (
        <div
          onClick={() => setSelectedSighting(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-2xl border border-border bg-card overflow-hidden shadow-2xl"
          >
            <div className="bg-[#0D1F17] text-white px-5 py-3.5 flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase text-[#F3A516]">
                  BẰNG CHỨNG NHẬN DIỆN YOLOv8 • ID #{selectedSighting.id}
                </p>
                <h3 className="font-display text-lg font-bold italic">
                  {selectedSighting.species} — {selectedSighting.confidence}%
                </h3>
              </div>
              <button
                onClick={() => setSelectedSighting(null)}
                className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="md:col-span-7 bg-black flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedSighting.image}
                  alt={selectedSighting.species}
                  className="max-h-[420px] w-full object-contain"
                />
              </div>
              <div className="md:col-span-5 p-5 space-y-3 text-xs">
                <div>
                  <p className="font-mono text-[10px] uppercase text-muted-foreground">Tên thông thường</p>
                  <p className="font-semibold text-sm mt-0.5">{selectedSighting.commonName}</p>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="rounded-lg bg-secondary/50 p-2.5">
                    <p className="font-mono text-[10px] text-muted-foreground">TRẠM CAMERA</p>
                    <p className="font-semibold mt-0.5">{selectedSighting.cameraName}</p>
                  </div>
                  <div className="rounded-lg bg-secondary/50 p-2.5">
                    <p className="font-mono text-[10px] text-muted-foreground">VI KHÍ HẬU</p>
                    <p className="font-mono font-semibold mt-0.5">
                      {selectedSighting.temperature}°C • {selectedSighting.humidity}%RH
                    </p>
                  </div>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase text-muted-foreground">Phân tích sinh học</p>
                  <p className="text-muted-foreground leading-relaxed mt-0.5">
                    {selectedSighting.description}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase text-muted-foreground">Phản ứng hệ thống</p>
                  <p className="font-semibold text-primary mt-0.5">{selectedSighting.actionTaken}</p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase text-muted-foreground">Khuyến nghị kỹ thuật</p>
                  <p className="text-muted-foreground leading-relaxed mt-0.5">
                    {selectedSighting.solution}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
