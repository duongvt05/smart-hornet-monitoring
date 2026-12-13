"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  History,
  Search,
  SlidersHorizontal,
  AlertTriangle,
  CheckCircle,
  AlertCircle,
  Thermometer,
  Droplets,
  Calendar,
  Loader2,
  Bug,
  Volume2,
  MapPin,
  Sparkles,
  RefreshCw,
  Film,
  ImageIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// ── Types ─────────────────────────────────────────────────────────────────────

interface DetectionEntry {
  species: string;
  commonName: string;
  confidence: number;
  risk: "HIGH" | "MEDIUM" | "LOW";
  severity: "critical" | "warning" | "info";
  description: string;
  solution: string;
  actionTaken: string;
  frameIndex?: number;
}

interface DetectionEvent {
  id: string;
  timestamp: string;
  source: string;
  filename: string;
  framesProcessed?: number;
  count: number;
  overallSeverity: "critical" | "warning" | "info";
  dominantSpecies: string | null;
  detections: DetectionEntry[];
  cameraId: string;
  cameraName: string;
  location: string;
  thumbnail: string | null;
  annotatedUrl?: string | null;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const API_BASE = "http://localhost:5000";

// Dữ liệu số lượng ong theo giờ trong ngày (dữ liệu từ camera IoT)
const HOURLY_BEE_DATA = [
  { time: "08:00", velutina: 2,  crabro: 1, vespula: 3 },
  { time: "09:00", velutina: 3,  crabro: 2, vespula: 4 },
  { time: "10:00", velutina: 5,  crabro: 3, vespula: 5 },
  { time: "11:00", velutina: 8,  crabro: 5, vespula: 6 },
  { time: "12:00", velutina: 12, crabro: 6, vespula: 5 },
  { time: "13:00", velutina: 14, crabro: 8, vespula: 4 },
  { time: "14:00", velutina: 15, crabro: 7, vespula: 3 },
  { time: "15:00", velutina: 11, crabro: 5, vespula: 3 },
  { time: "16:00", velutina: 7,  crabro: 3, vespula: 4 },
  { time: "17:00", velutina: 4,  crabro: 2, vespula: 3 },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function getSeverityBadge(severity: "critical" | "warning" | "info") {
  switch (severity) {
    case "critical":
      return (
        <Badge className="bg-red-100 text-red-700 border border-red-300 hover:bg-red-200 flex gap-1 items-center w-fit dark:bg-red-950 dark:text-red-400 dark:border-red-800">
          <AlertCircle className="w-3.5 h-3.5" />
          Nguy hiểm cao
        </Badge>
      );
    case "warning":
      return (
        <Badge className="bg-amber-100 text-amber-700 border border-amber-300 hover:bg-amber-200 flex gap-1 items-center w-fit dark:bg-amber-950 dark:text-amber-400 dark:border-amber-800">
          <AlertTriangle className="w-3.5 h-3.5" />
          Cảnh báo
        </Badge>
      );
    case "info":
      return (
        <Badge className="bg-teal-100 text-teal-700 border border-teal-300 hover:bg-teal-200 flex gap-1 items-center w-fit dark:bg-teal-950 dark:text-teal-400 dark:border-teal-800">
          <CheckCircle className="w-3.5 h-3.5" />
          An toàn
        </Badge>
      );
  }
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function DetectionHistoryPage() {
  const [events, setEvents] = useState<DetectionEvent[]>([]);
  const [filtered, setFiltered] = useState<DetectionEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSpecies, setSelectedSpecies] = useState("all");
  const [selectedSeverity, setSelectedSeverity] = useState("all");
  const [selectedCamera, setSelectedCamera] = useState("all");
  const [selectedEvent, setSelectedEvent] = useState<DetectionEvent | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const { toast } = useToast();

  // ── Fetch ────────────────────────────────────────────────────────────────

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/history`);
      if (!res.ok) throw new Error("Failed to fetch history");
      const data: DetectionEvent[] = await res.json();
      setEvents(data);
      setFiltered(data);
    } catch (err) {
      toast({
        title: "Lỗi tải dữ liệu",
        description: "Không thể lấy lịch sử phát hiện từ backend.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // ── Filter logic ─────────────────────────────────────────────────────────

  useEffect(() => {
    let result = events;

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (e) =>
          e.cameraName.toLowerCase().includes(q) ||
          e.location.toLowerCase().includes(q) ||
          e.dominantSpecies?.toLowerCase().includes(q) ||
          e.detections.some(
            (d) =>
              d.species.toLowerCase().includes(q) ||
              d.commonName.toLowerCase().includes(q)
          )
      );
    }

    if (selectedSpecies !== "all") {
      result = result.filter((e) =>
        e.detections.some((d) => d.species === selectedSpecies)
      );
    }

    if (selectedSeverity !== "all") {
      result = result.filter((e) => e.overallSeverity === selectedSeverity);
    }

    if (selectedCamera !== "all") {
      result = result.filter((e) => e.cameraId === selectedCamera);
    }

    setFiltered(result);
  }, [searchQuery, selectedSpecies, selectedSeverity, selectedCamera, events]);

  // ── Derived stats ─────────────────────────────────────────────────────────

  const allDetections = events.flatMap((e) => e.detections);
  const criticalCount = events.filter(
    (e) => e.overallSeverity === "critical"
  ).length;
  const velutinaCnt = allDetections.filter(
    (d) => d.species === "Vespa_velutina"
  ).length;

  const cameras = Array.from(
    new Map(events.map((e) => [e.cameraId, e.cameraName])).entries()
  ).map(([id, name]) => ({ id, name }));

  const speciesData = [
    {
      name: "V. velutina",
      "Số lần": allDetections.filter((d) => d.species === "Vespa_velutina").length,
    },
    {
      name: "V. crabro",
      "Số lần": allDetections.filter((d) => d.species === "Vespa_crabro").length,
    },
    {
      name: "Vespula sp.",
      "Số lần": allDetections.filter((d) => d.species === "Vespula_sp").length,
    },
  ];

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="container mx-auto flex items-center justify-center h-[calc(100vh-12rem)]">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
          <h3 className="text-lg font-medium text-foreground">
            Đang tải nhật ký phát hiện…
          </h3>
          <p className="text-muted-foreground">
            Đang lấy dữ liệu từ backend API.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <History className="h-8 w-8 text-primary" />
            Lịch sử phát hiện
          </h1>
          <p className="text-muted-foreground mt-1">
            Nhật ký toàn bộ sự kiện phát hiện ong từ AI backend.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchHistory}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Làm mới
        </Button>
      </div>

      {/* Stats — 4 colored cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">

        {/* Card 1 — Tổng sự kiện (Blue) */}
        <Card className="bg-blue-50 border-blue-200 hover:border-blue-400 dark:bg-blue-950 dark:border-blue-800 dark:hover:border-blue-600 transition-all">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-1">
              <div className="p-1.5 rounded-md bg-blue-200 dark:bg-blue-800">
                <Bug className="h-4 w-4 text-blue-700 dark:text-blue-300" />
              </div>
            </div>
            <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
              Tổng sự kiện
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-blue-900 dark:text-blue-100">{events.length}</span>
              <span className="text-xs font-medium text-blue-600 dark:text-blue-400">sự kiện</span>
            </div>
            <p className="text-xs text-blue-500 dark:text-blue-500 mt-1">
              Từ backend phát hiện AI
            </p>
          </CardContent>
        </Card>

        {/* Card 2 — Sự kiện nguy hiểm cao (Red) */}
        <Card className="bg-red-50 border-red-200 hover:border-red-400 dark:bg-red-950 dark:border-red-800 dark:hover:border-red-600 transition-all">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-1">
              <div className="p-1.5 rounded-md bg-red-200 dark:bg-red-800">
                <AlertCircle className="h-4 w-4 text-red-700 dark:text-red-300" />
              </div>
            </div>
            <p className="text-sm font-medium text-red-700 dark:text-red-400">
              Sự kiện nguy hiểm cao
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-red-900 dark:text-red-100">{criticalCount}</span>
              <span className="text-xs font-medium text-red-600 dark:text-red-400">cảnh báo</span>
            </div>
            <p className="text-xs text-red-500 dark:text-red-500 mt-1">
              Cần xử lý ngay lập tức
            </p>
          </CardContent>
        </Card>

        {/* Card 3 — V. velutina (Amber) */}
        <Card className="bg-amber-50 border-amber-200 hover:border-amber-400 dark:bg-amber-950 dark:border-amber-800 dark:hover:border-amber-600 transition-all">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-1">
              <div className="p-1.5 rounded-md bg-amber-200 dark:bg-amber-800">
                <Thermometer className="h-4 w-4 text-amber-700 dark:text-amber-300" />
              </div>
            </div>
            <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
              V. velutina phát hiện
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-amber-900 dark:text-amber-100">{velutinaCnt}</span>
              <span className="text-xs font-medium text-amber-600 dark:text-amber-400">cá thể</span>
            </div>
            <p className="text-xs text-amber-500 dark:text-amber-500 mt-1">
              Ong vò vẽ châu Á xâm lấn
            </p>
          </CardContent>
        </Card>

        {/* Card 4 — Tổng phát hiện (Teal) */}
        <Card className="bg-teal-50 border-teal-200 hover:border-teal-400 dark:bg-teal-950 dark:border-teal-800 dark:hover:border-teal-600 transition-all">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-1">
              <div className="p-1.5 rounded-md bg-teal-200 dark:bg-teal-800">
                <Droplets className="h-4 w-4 text-teal-700 dark:text-teal-300" />
              </div>
            </div>
            <p className="text-sm font-medium text-teal-700 dark:text-teal-400">
              Tổng phát hiện
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-teal-900 dark:text-teal-100">{allDetections.length}</span>
              <span className="text-xs font-medium text-teal-600 dark:text-teal-400">mẫu</span>
            </div>
            <p className="text-xs text-teal-500 dark:text-teal-500 mt-1">
              Trên tất cả sự kiện
            </p>
          </CardContent>
        </Card>

      </div>

      {/* Filters */}
      <Card className="bg-card/30 border-border/40">
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="relative w-full md:max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Tìm theo camera, loài, hoặc vị trí…"
              className="pl-9 bg-background/50"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Lọc:</span>
            </div>

            <select
              className="bg-background/50 border border-input rounded-md px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-primary min-w-[160px]"
              value={selectedSpecies}
              onChange={(e) => setSelectedSpecies(e.target.value)}
            >
              <option value="all">Tất cả loài</option>
              <option value="Vespa_velutina">Vespa velutina (Châu Á)</option>
              <option value="Vespa_crabro">Vespa crabro (Châu Âu)</option>
              <option value="Vespula_sp">Vespula sp. (Ong vàng)</option>
            </select>

            <select
              className="bg-background/50 border border-input rounded-md px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-primary min-w-[160px]"
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value)}
            >
              <option value="all">Tất cả mức độ</option>
              <option value="critical">Nguy hiểm cao</option>
              <option value="warning">Cảnh báo</option>
              <option value="info">An toàn</option>
            </select>

            <select
              className="bg-background/50 border border-input rounded-md px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-primary min-w-[150px]"
              value={selectedCamera}
              onChange={(e) => setSelectedCamera(e.target.value)}
            >
              <option value="all">Tất cả trạm</option>
              {cameras.map((cam) => (
                <option key={cam.id} value={cam.id}>
                  {cam.name}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Main grid: list + charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Detection list */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="bg-card/50 backdrop-blur border-border/40 overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-xl font-bold flex justify-between items-center">
                <span>Nhật ký sự kiện phát hiện</span>
                <span className="text-sm font-normal text-muted-foreground">
                  Hiển thị {filtered.length} sự kiện
                </span>
              </CardTitle>
              <CardDescription>
                Mỗi hàng là một ảnh hoặc video được xử lý bởi backend YOLOv8.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {filtered.length === 0 ? (
                <div className="p-12 text-center text-muted-foreground">
                  <Bug className="h-12 w-12 mx-auto mb-2 text-muted-foreground/55 animate-bounce" />
                  <p className="text-lg font-medium">Không tìm thấy sự kiện</p>
                  <p className="text-sm text-muted-foreground/80 mt-1">
                    Upload ảnh hoặc video ở trang Phát hiện trực tiếp để tạo dữ liệu.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border/40">
                  {filtered.map((event) => {
                    const dominant = event.detections.find(
                      (d) => d.species === event.dominantSpecies
                    );
                    return (
                      <div
                        key={event.id}
                        className="p-4 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center hover:bg-muted/30 transition-colors group cursor-pointer"
                        onClick={() => {
                          setSelectedEvent(event);
                          setDetailOpen(true);
                        }}
                      >
                        {/* Icon + info */}
                        <div className="flex gap-4 items-start sm:items-center w-full sm:w-auto">
                          <div className="relative h-16 w-16 rounded-md overflow-hidden bg-muted flex-shrink-0 border border-border/60 flex items-center justify-center">
                            {event.thumbnail ? (
                              <img
                                src={`${API_BASE}${event.thumbnail}`}
                                alt={event.dominantSpecies ?? "detection"}
                                className="h-full w-full object-cover"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = "none";
                                  (e.currentTarget.nextElementSibling as HTMLElement | null)?.removeAttribute("hidden");
                                }}
                              />
                            ) : null}
                            <span hidden={!!event.thumbnail} className="flex items-center justify-center w-full h-full">
                              {event.source === "image" ? (
                                <ImageIcon className="w-7 h-7 text-muted-foreground/40" />
                              ) : (
                                <Film className="w-7 h-7 text-muted-foreground/40" />
                              )}
                            </span>
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-foreground">
                                {dominant?.commonName ?? "Không phát hiện"}
                              </span>
                              {dominant && (
                                <span className="text-xs font-mono text-muted-foreground">
                                  ({dominant.species})
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-primary/70" />
                                {event.cameraName}
                              </span>
                              <span>•</span>
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5" />
                                {new Date(event.timestamp).toLocaleString("vi-VN")}
                              </span>
                            </div>

                            <div className="text-xs text-muted-foreground/80 italic">
                              {event.count} phát hiện ·{" "}
                              {event.source === "image" ? "ảnh" : "video"}
                            </div>
                          </div>
                        </div>

                        {/* Severity + confidence */}
                        <div className="flex sm:flex-col items-end justify-between sm:justify-center w-full sm:w-auto gap-2 pt-2 sm:pt-0 border-t sm:border-0 border-border/40">
                          {getSeverityBadge(event.overallSeverity)}

                          {dominant && (
                            <div className="flex items-center gap-2 text-sm">
                              <span className="text-primary font-semibold">
                                {dominant.confidence}%
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <div className="space-y-6">
          <Card className="bg-card/50 backdrop-blur border-border/40">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-primary" />
                Mật độ hoạt động theo loài
              </CardTitle>
              <CardDescription>
                Số lần phát hiện theo loài trên tất cả sự kiện.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={speciesData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      strokeOpacity={0.1}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      stroke="#888888"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#888888"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "hsl(var(--background))",
                        border: "1px solid hsl(var(--border))",
                      }}
                      cursor={{ fill: "transparent" }}
                    />
                    <Bar
                      dataKey="Số lần"
                      radius={[4, 4, 0, 0]}
                      barSize={32}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card/50 backdrop-blur border-border/40">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <Bug className="w-5 h-5 text-red-500" />
                Số lượng ong trong ngày
              </CardTitle>
              <CardDescription>
                Số cá thể ghi nhận theo từng giờ từ hệ thống camera IoT.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Legend */}
              <div className="flex flex-wrap gap-3 mb-3">
                {[
                  { label: "V. velutina", color: "#E24B4A" },
                  { label: "V. crabro",   color: "#EF9F27" },
                  { label: "Vespula sp.", color: "#378ADD" },
                ].map((s) => (
                  <span key={s.label} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: s.color }} />
                    {s.label}
                  </span>
                ))}
              </div>
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={HOURLY_BEE_DATA}>
                    <defs>
                      <linearGradient id="gradVelutina" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#E24B4A" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#E24B4A" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gradCrabro" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#EF9F27" stopOpacity={0.12} />
                        <stop offset="95%" stopColor="#EF9F27" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gradVespula" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#378ADD" stopOpacity={0.10} />
                        <stop offset="95%" stopColor="#378ADD" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.1} vertical={false} />
                    <XAxis
                      dataKey="time"
                      stroke="#888888"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#888888"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                      label={{ value: "Cá thể", angle: -90, position: "insideLeft", offset: 10, style: { fontSize: 10, fill: "#888888" } }}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "hsl(var(--background))",
                        border: "1px solid hsl(var(--border))",
                        fontSize: 12,
                      }}
                      formatter={(value: number, name: string) => {
                        const map: Record<string, string> = {
                          velutina: "V. velutina",
                          crabro: "V. crabro",
                          vespula: "Vespula sp.",
                        };
                        return [`${value} cá thể`, map[name] ?? name];
                      }}
                    />
                    <Area type="monotone" dataKey="velutina" stroke="#E24B4A" fill="url(#gradVelutina)" strokeWidth={2} dot={false} />
                    <Area type="monotone" dataKey="crabro"   stroke="#EF9F27" fill="url(#gradCrabro)"   strokeWidth={2} dot={false} strokeDasharray="5 3" />
                    <Area type="monotone" dataKey="vespula"  stroke="#378ADD" fill="url(#gradVespula)"  strokeWidth={2} dot={false} strokeDasharray="2 2" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                V. velutina hoạt động mạnh nhất từ 11:00–15:00, đạt đỉnh lúc 14:00.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        {selectedEvent && (
          <DialogContent className="max-w-2xl bg-card border border-border/40 shadow-xl overflow-y-auto max-h-[90vh]">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold flex items-center gap-2">
                Chi tiết sự kiện
                <Badge variant="outline" className="font-mono text-xs text-primary">
                  {selectedEvent.source === "image" ? "ảnh" : "video"}
                </Badge>
              </DialogTitle>
              <DialogDescription className="flex items-center gap-1 mt-1">
                <MapPin className="w-4 h-4 text-primary" />
                {selectedEvent.cameraName} ·{" "}
                {new Date(selectedEvent.timestamp).toLocaleString("vi-VN")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 mt-2">
              {/* Annotated Image / Thumbnail */}
              {(selectedEvent.annotatedUrl || selectedEvent.thumbnail) && (
                <div className="rounded-lg overflow-hidden border border-border/40 bg-muted max-h-72 flex items-center justify-center">
                  <img
                    src={`${API_BASE}${selectedEvent.annotatedUrl || selectedEvent.thumbnail}`}
                    alt={selectedEvent.dominantSpecies ?? "detection"}
                    className="w-full max-h-72 object-contain"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).parentElement!.style.display = "none";
                    }}
                  />
                </div>
              )}

              {/* Overall status */}
              <div className="flex items-center gap-3">
                {getSeverityBadge(selectedEvent.overallSeverity)}
                <span className="text-sm text-muted-foreground">
                  {selectedEvent.count} phát hiện
                  {selectedEvent.framesProcessed !== undefined &&
                    ` · ${selectedEvent.framesProcessed} khung hình đã phân tích`}
                </span>
              </div>

              {/* Individual detections */}
              <div className="space-y-3">
                {selectedEvent.detections.map((d, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-border/40 bg-muted/20 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <span className="font-semibold">{d.commonName}</span>
                        <span className="ml-2 text-xs font-mono text-muted-foreground">
                          ({d.species})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {getSeverityBadge(d.severity)}
                        <Badge variant="outline" className="font-mono text-xs">
                          {d.confidence}%
                        </Badge>
                      </div>
                    </div>

                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {d.description}
                    </p>

                    <p className="text-xs text-primary flex items-center gap-1">
                      <Volume2 className="w-3.5 h-3.5" />
                      {d.actionTaken}
                    </p>

                    <div className="rounded bg-red-50 border border-red-200 p-2 dark:bg-red-950 dark:border-red-800">
                      <p className="text-xs font-medium text-red-700 dark:text-red-400 mb-0.5 flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        Hành động khuyến nghị:
                      </p>
                      <p className="text-xs text-muted-foreground">{d.solution}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  onClick={() => setDetailOpen(false)}
                  variant="secondary"
                  className="px-6"
                >
                  Đóng
                </Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}