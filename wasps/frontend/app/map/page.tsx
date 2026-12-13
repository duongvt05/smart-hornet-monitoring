"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Compass,
  Droplets,
  Eye,
  Flame,
  Layers,
  MapPin,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Thermometer,
  Navigation,
} from "lucide-react";
import PublicNavbar from "@/components/layout/public-navbar";
import {
  DEFAULT_GARDEN_STATIONS,
  GardenStation,
} from "@/components/streaming/apiary-realtime-observatory";
import { Detection, getDetections } from "@/lib/data/detections";
import { API_V1, resolveMediaUrl } from "@/lib/api-config";

const SPECIES_FILTERS = [
  { key: "ALL", label: "Tất cả loài", color: "#F3A516" },
  { key: "Vespa velutina", label: "Vespa velutina", color: "#E34635" },
  { key: "Vespa mandarinia", label: "Vespa mandarinia", color: "#A855F7" },
  { key: "Vespa crabro", label: "Vespa crabro", color: "#F3A516" },
  { key: "Vespa tropica", label: "Vespa tropica", color: "#EF4444" },
  { key: "Vespula sp.", label: "Vespula sp.", color: "#0EA5E9" },
  { key: "Apis mellifera", label: "Apis mellifera", color: "#2DB370" },
];

// Baseline biodiversity distribution per camera trap when filtered or combined with live DB events
const STATION_BASELINE_SPECIES: Record<string, Record<string, number>> = {
  "garden-01": { "Apis mellifera": 42, "Vespa velutina": 6, "Vespula sp.": 4 },
  "garden-02": { "Vespa velutina": 18, "Vespa crabro": 11, "Apis mellifera": 29 },
  "garden-03": { "Vespa velutina": 22, "Vespa tropica": 14, "Vespa crabro": 9 },
  "garden-04": { "Vespa crabro": 19, "Vespa velutina": 15, "Vespula sp.": 8, "Apis mellifera": 16 },
  "garden-05": { "Vespa tropica": 16, "Vespa crabro": 12, "Vespula sp.": 7 },
  "garden-06": { "Apis mellifera": 58, "Vespula sp.": 2 },
  "garden-07": { "Vespa mandarinia": 13, "Apis mellifera": 47, "Vespa velutina": 8 },
};

function mapDetectionToStationId(det: Detection, index: number): string {
  const raw = `${det.cameraId} ${det.cameraName}`.toLowerCase();
  for (let i = 1; i <= 7; i++) {
    if (raw.includes(`0${i}`) || raw.includes(`camera-${i}`) || raw.includes(`cam${i + 1}`)) {
      return `garden-0${i}`;
    }
  }
  return `garden-0${(index % 7) + 1}`;
}

export default function WildlifeInsightsMapPage() {
  const [stations, setStations] = useState<GardenStation[]>(DEFAULT_GARDEN_STATIONS);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string>("garden-03");
  const [speciesFilter, setSpeciesFilter] = useState<string>("ALL");
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [showFlightCorridors, setShowFlightCorridors] = useState<boolean>(true);

  useEffect(() => {
    getDetections().then(setDetections);
    fetch(`${API_V1}/garden/stations`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setStations(
            data.map((item: GardenStation, idx: number) => ({
              ...DEFAULT_GARDEN_STATIONS[idx % DEFAULT_GARDEN_STATIONS.length],
              ...item,
              code: item.code?.replace("TRẠM ", "CAM-") || `CAM-0${idx + 1}`,
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  // Aggregate species counts & sightings per station
  const stationStats = useMemo(() => {
    const map: Record<
      string,
      {
        total: number;
        threats: number;
        beneficial: number;
        speciesCounts: Record<string, number>;
        recentDetections: Detection[];
      }
    > = {};

    for (const st of stations) {
      const base = STATION_BASELINE_SPECIES[st.id] || {};
      const counts: Record<string, number> = { ...base };
      map[st.id] = {
        total: 0,
        threats: 0,
        beneficial: 0,
        speciesCounts: counts,
        recentDetections: [],
      };
    }

    detections.forEach((det, idx) => {
      const stId = mapDetectionToStationId(det, idx);
      const bucket = map[stId];
      if (!bucket) return;
      bucket.speciesCounts[det.species] = (bucket.speciesCounts[det.species] || 0) + 1;
      if (speciesFilter === "ALL" || det.species.toLowerCase().includes(speciesFilter.toLowerCase())) {
        bucket.recentDetections.push(det);
      }
    });

    for (const st of stations) {
      const bucket = map[st.id];
      if (!bucket) continue;
      let total = 0;
      let threats = 0;
      let beneficial = 0;
      Object.entries(bucket.speciesCounts).forEach(([sp, count]) => {
        if (speciesFilter !== "ALL" && !sp.toLowerCase().includes(speciesFilter.toLowerCase())) {
          return;
        }
        total += count;
        if (sp.includes("Apis") || sp.includes("Bombus")) {
          beneficial += count;
        } else {
          threats += count;
        }
      });
      bucket.total = total;
      bucket.threats = threats;
      bucket.beneficial = beneficial;
    }

    return map;
  }, [stations, detections, speciesFilter]);

  const selectedStation =
    stations.find((s) => s.id === selectedStationId) || stations[0] || DEFAULT_GARDEN_STATIONS[0];
  const selectedStat = stationStats[selectedStation.id] || {
    total: 0,
    threats: 0,
    beneficial: 0,
    speciesCounts: {},
    recentDetections: [],
  };

  const totalSightingsFiltered = Object.values(stationStats).reduce((acc, s) => acc + s.total, 0);
  const totalThreatsFiltered = Object.values(stationStats).reduce((acc, s) => acc + s.threats, 0);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicNavbar />

      {/* WILDLIFE INSIGHTS INSPIRED SUBHEADER */}
      <section className="border-b border-white/10 bg-[#0B1B13] text-white">
        <div className="container mx-auto px-4 lg:px-8 py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[#2DB370]">
              <Compass className="h-3.5 w-3.5 text-[#F3A516]" />
              SPATIAL BIODIVERSITY &amp; CAMERA-TRAP DISTRIBUTION MAP
            </div>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight">
              Bản Đồ Phân Bố Loài &amp; Mạng Lưới Trạm Bẫy Ảnh AI
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Định vị không gian GPS của 7 trạm camera quanh trại ong, vùng đệm bìa rừng và mật độ xuất hiện của từng loài ong bắp cày xâm lấn theo thời gian thực.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0 font-mono">
            <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5">
              <p className="text-[10px] uppercase text-emerald-300/80">Tổng lượt phân bố</p>
              <p className="font-display text-2xl font-bold text-white">{totalSightingsFiltered}</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5">
              <p className="text-[10px] uppercase text-[#FF7A6B]">Điểm nóng Ong bắp cày</p>
              <p className="font-display text-2xl font-bold text-[#F3A516]">{totalThreatsFiltered}</p>
            </div>
          </div>
        </div>
      </section>

      <main className="container mx-auto px-4 lg:px-8 py-6 lg:py-8 space-y-6 flex-1">
        {/* SPECIES & LAYER FILTER BAR */}
        <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {SPECIES_FILTERS.map((sp) => {
              const active = speciesFilter === sp.key;
              return (
                <button
                  key={sp.key}
                  onClick={() => setSpeciesFilter(sp.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? "bg-[#18432E] text-white shadow-sm ring-1 ring-[#F3A516]/50"
                      : "bg-secondary/60 text-foreground hover:bg-secondary"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: sp.color }}
                  />
                  <span className={sp.key !== "ALL" ? "italic" : ""}>{sp.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <button
              onClick={() => setShowHeatmap((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold transition-colors ${
                showHeatmap
                  ? "border-[#E34635]/50 bg-[#E34635]/10 text-[#E34635]"
                  : "border-border bg-background text-muted-foreground"
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              Heatmap Mật độ
            </button>
            <button
              onClick={() => setShowFlightCorridors((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold transition-colors ${
                showFlightCorridors
                  ? "border-[#2DB370]/50 bg-[#2DB370]/10 text-[#1E8E54] dark:text-[#2DB370]"
                  : "border-border bg-background text-muted-foreground"
              }`}
            >
              <Navigation className="h-3.5 w-3.5" />
              Hành lang Bay Trinh sát
            </button>
          </div>
        </div>

        {/* MAIN GIS VIEWPORT (8 COLS) + STATION INSPECTOR DRAWER (4 COLS) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT 8 COLS: INTERACTIVE TOPOGRAPHIC ECOLOGICAL MAP */}
          <div className="xl:col-span-8 rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
            <div className="border-b border-border px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-secondary/30">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Layers className="h-4 w-4 text-primary" />
                <span>Bản đồ Địa hình Sinh thái Vườn Ong (21.028°N, 105.855°E • Tỷ lệ 1:1.500)</span>
              </div>
              <span className="font-mono text-[11px] text-muted-foreground">
                Nhấp vào trạm CAM-01 → CAM-07 để xem ảnh chụp &amp; luồng trực tiếp
              </span>
            </div>

            <div className="relative aspect-[16/10] w-full bg-[#102419] text-white overflow-hidden select-none">
              {/* Topographic & Ecological SVG Base */}
              <svg viewBox="0 0 800 500" className="h-full w-full">
                <defs>
                  <pattern id="gisGrid" width="80" height="80" patternUnits="userSpaceOnUse">
                    <path
                      d="M 80 0 L 0 0 0 80"
                      fill="none"
                      stroke="rgba(255,255,255,0.07)"
                      strokeWidth="1"
                    />
                  </pattern>
                  <radialGradient id="threatHeat" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="rgba(227, 70, 53, 0.55)" />
                    <stop offset="55%" stopColor="rgba(243, 165, 22, 0.25)" />
                    <stop offset="100%" stopColor="rgba(227, 70, 53, 0)" />
                  </radialGradient>
                  <radialGradient id="safeHeat" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="rgba(45, 179, 112, 0.42)" />
                    <stop offset="100%" stopColor="rgba(45, 179, 112, 0)" />
                  </radialGradient>
                </defs>

                {/* Base Terrain */}
                <rect width="800" height="500" fill="#0F2318" />
                <rect width="800" height="500" fill="url(#gisGrid)" />

                {/* Northern Dense Forest Zone */}
                <path
                  d="M0,0 L800,0 L800,155 Q640,190 480,135 T180,150 L0,130 Z"
                  fill="#173826"
                  stroke="rgba(45,179,112,0.25)"
                  strokeWidth="1.5"
                />

                {/* Topographic Contour Lines */}
                <path
                  d="M-20,220 Q220,170 430,225 T820,195"
                  fill="none"
                  stroke="rgba(255,255,255,0.09)"
                  strokeDasharray="5 5"
                />
                <path
                  d="M-20,350 Q260,300 510,360 T820,330"
                  fill="none"
                  stroke="rgba(255,255,255,0.09)"
                  strokeDasharray="5 5"
                />

                {/* Pollinator Stream / Water Source */}
                <path
                  d="M0,435 Q210,395 410,445 T800,415 L800,500 L0,500 Z"
                  fill="rgba(14, 116, 144, 0.22)"
                />

                {/* Apiary Patrol Trail */}
                <path
                  d="M70,410 Q240,295 400,260 T710,145"
                  fill="none"
                  stroke="rgba(243, 165, 22, 0.35)"
                  strokeWidth="10"
                  strokeLinecap="round"
                />

                {/* Wooden Apiary Hive Clusters */}
                <g fill="rgba(243,165,22,0.16)" stroke="rgba(243,165,22,0.55)" strokeWidth="1.5">
                  <rect x="145" y="235" width="76" height="46" rx="6" />
                  <rect x="330" y="165" width="84" height="50" rx="6" />
                  <rect x="460" y="275" width="76" height="46" rx="6" />
                  <rect x="245" y="345" width="78" height="46" rx="6" />
                </g>

                {/* Zone Labels */}
                <text x="24" y="36" fill="rgba(167,243,208,0.7)" fontSize="12" fontFamily="monospace">
                  VÀNH ĐAI RỪNG TỰ NHIÊN PHÍA BẮC (NGUỒN ONG BẮP CÀY TRINH SÁT)
                </text>
                <text x="24" y="222" fill="rgba(253,230,138,0.75)" fontSize="11" fontFamily="monospace">
                  KHU A &amp; B • DÃY THÙNG ONG GỖ SỒI TRUNG TÂM
                </text>
                <text x="485" y="345" fill="rgba(253,230,138,0.75)" fontSize="11" fontFamily="monospace">
                  KHU D &amp; G • VƯỜN CÂY ĂN QUẢ &amp; THỀM ĐÁP
                </text>
                <text x="24" y="478" fill="rgba(125,211,252,0.75)" fontSize="11" fontFamily="monospace">
                  SUỐI NƯỚC SINH THÁI &amp; ĐỒNG HOA THỤ PHẤN PHÍA NAM
                </text>

                {/* Threat & Pollinator Heatmap Layer */}
                {showHeatmap &&
                  stations.map((st) => {
                    const stat = stationStats[st.id];
                    if (!stat || stat.total === 0) return null;
                    const cx = (st.mapX / 100) * 800;
                    const cy = (st.mapY / 100) * 500;
                    const radius = Math.min(135, Math.max(55, stat.total * 2.1));
                    const isThreatHeavy = stat.threats >= stat.beneficial;
                    return (
                      <circle
                        key={`heat-${st.id}`}
                        cx={cx}
                        cy={cy}
                        r={radius}
                        fill={isThreatHeavy ? "url(#threatHeat)" : "url(#safeHeat)"}
                      />
                    );
                  })}

                {/* Hornet Scout Flight Corridor Vectors */}
                {showFlightCorridors && (
                  <g stroke="rgba(227, 70, 53, 0.7)" strokeWidth="2" strokeDasharray="6 5" fill="none">
                    <path d="M576,120 Q475,155 368,190" />
                    <path d="M664,260 Q580,280 496,300" />
                    <path d="M496,300 Q460,350 432,400" />
                  </g>
                )}
              </svg>

              {/* Interactive Camera-Trap GPS Pins */}
              {stations.map((st) => {
                const stat = stationStats[st.id];
                const isSelected = st.id === selectedStation.id;
                const threatCount = stat?.threats ?? 0;
                const totalCount = stat?.total ?? 0;

                return (
                  <button
                    key={st.id}
                    onClick={() => setSelectedStationId(st.id)}
                    style={{ left: `${st.mapX}%`, top: `${st.mapY}%` }}
                    className={`-translate-x-1/2 -translate-y-1/2 absolute group transition-all ${
                      isSelected ? "z-30 scale-110" : "z-20 hover:scale-105"
                    }`}
                  >
                    <div
                      className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-xs font-bold shadow-lg border transition-colors ${
                        isSelected
                          ? "bg-[#F3A516] text-[#0D1F17] border-white ring-4 ring-[#F3A516]/35"
                          : threatCount > 12
                          ? "bg-[#E34635] text-white border-white/80"
                          : "bg-[#0D1F17]/95 text-white border-[#2DB370]/70"
                      }`}
                    >
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span>{st.code}</span>
                      <span className="rounded-full bg-black/25 px-1.5 py-0.2 text-[10px]">
                        {totalCount}
                      </span>
                    </div>
                  </button>
                );
              })}

              {/* Map Legend Overlay */}
              <div className="absolute bottom-3 right-3 rounded-xl bg-black/75 border border-white/15 px-3.5 py-2.5 text-[11px] font-mono backdrop-blur-md space-y-1">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E34635]" />
                  <span>Điểm nóng Ong bắp cày xâm lấn</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#2DB370]" />
                  <span>Vùng mật độ Ong mật an toàn</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F3A516]" />
                  <span>Trạm Camera đang chọn</span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT 4 COLS: WILDLIFE INSIGHTS CAMERA-TRAP STATION INSPECTOR */}
          <div className="xl:col-span-4 space-y-4">
            <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
              {/* Station Header */}
              <div className="bg-[#0D1F17] text-white p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-[#F3A516] px-2.5 py-0.5 font-mono text-xs font-bold text-[#0D1F17]">
                    {selectedStation.code} • ONLINE
                  </span>
                  <span className="font-mono text-[11px] text-emerald-300">
                    {selectedStation.gps || "21.0289° N, 105.8548° E"}
                  </span>
                </div>
                <h2 className="font-display text-lg font-bold">{selectedStation.name}</h2>
                <p className="text-xs text-slate-300">{selectedStation.zone}</p>
              </div>

              {/* Embedded Live Camera Preview */}
              <div className="relative aspect-video bg-black">
                <video
                  key={selectedStation.videoFile}
                  src={resolveMediaUrl(selectedStation.videoUrl)}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />
                <div className="absolute top-2.5 left-2.5 rounded bg-black/75 px-2 py-0.5 font-mono text-[10px] text-[#2DB370] border border-[#2DB370]/40">
                  LIVE CAMERA TRAP PREVIEW
                </div>
                <Link
                  href={`/live-detection?station=${selectedStation.id}`}
                  className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#F3A516] px-3 py-1.5 text-xs font-bold text-[#0D1F17] shadow hover:bg-[#f7b334] transition-colors"
                >
                  <Radio className="h-3.5 w-3.5" />
                  Mở Quét YOLOv8 Trạm Này
                </Link>
              </div>

              {/* Microclimate & Sighting Summary */}
              <div className="grid grid-cols-3 divide-x divide-border border-b border-border bg-secondary/25 text-center py-2.5">
                <div>
                  <p className="font-mono text-[10px] text-muted-foreground">NHIỆT ĐỘ</p>
                  <p className="font-display text-base font-bold flex items-center justify-center gap-1">
                    <Thermometer className="h-3.5 w-3.5 text-[#F3A516]" />
                    {selectedStation.tempC}°C
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[10px] text-muted-foreground">ĐỘ ẨM</p>
                  <p className="font-display text-base font-bold flex items-center justify-center gap-1">
                    <Droplets className="h-3.5 w-3.5 text-sky-500" />
                    {selectedStation.humidityPct}%
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[10px] text-muted-foreground">GHI NHẬN</p>
                  <p className="font-display text-base font-bold text-primary">
                    {selectedStat.total} lượt
                  </p>
                </div>
              </div>

              {/* Species Distribution Breakdown at this Station */}
              <div className="p-4 space-y-3">
                <h3 className="font-display text-sm font-bold">
                  Cấu Trúc Đa Dạng Loài Tại {selectedStation.code}
                </h3>
                <div className="space-y-2.5">
                  {Object.entries(selectedStat.speciesCounts)
                    .filter(
                      ([sp]) =>
                        speciesFilter === "ALL" ||
                        sp.toLowerCase().includes(speciesFilter.toLowerCase())
                    )
                    .sort((a, b) => b[1] - a[1])
                    .map(([sp, count]) => {
                      const pct =
                        selectedStat.total > 0
                          ? Math.min(100, Math.round((count / selectedStat.total) * 100))
                          : 0;
                      const isSafe = sp.includes("Apis") || sp.includes("Bombus");
                      return (
                        <div key={sp} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium italic flex items-center gap-1.5">
                              {isSafe ? (
                                <ShieldCheck className="h-3.5 w-3.5 text-[#2DB370]" />
                              ) : (
                                <ShieldAlert className="h-3.5 w-3.5 text-[#E34635]" />
                              )}
                              {sp}
                            </span>
                            <span className="font-mono text-[11px] font-semibold">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: isSafe ? "#2DB370" : "#E34635",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>

                {/* Recent Camera-Trap Images from DB */}
                {selectedStat.recentDetections.length > 0 && (
                  <div className="pt-3 border-t border-border space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Ảnh Bẫy Ảnh Gần Nhất
                      </span>
                      <Link href="/alerts" className="text-xs font-semibold text-primary hover:underline">
                        Nhật ký đầy đủ →
                      </Link>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {selectedStat.recentDetections.slice(0, 2).map((det) => (
                        <div
                          key={det.id}
                          className="rounded-lg border border-border overflow-hidden bg-background"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={det.thumbnail}
                            alt={det.species}
                            className="h-20 w-full object-cover"
                          />
                          <div className="p-1.5">
                            <p className="text-[11px] font-bold italic truncate">{det.species}</p>
                            <p className="font-mono text-[10px] text-muted-foreground">
                              Tin cậy: {det.confidence}%
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
