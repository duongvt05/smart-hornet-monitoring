"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getCamerasClient } from "@/lib/data/cameras";
import { getDetections, Detection } from "@/lib/data/detections";
import {
  FALLBACK_SPECIES,
  SpeciesInfo,
  SystemOverview,
  fetchSpeciesCatalog,
  fetchSystemOverview,
} from "@/lib/data/species";
import { Camera } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useNotifications } from "@/lib/hooks/use-notifications";
import {
  Loader2,
  Camera as CameraIcon,
  ShieldAlert,
  Bell,
  History,
  CheckCircle2,
  AlertTriangle,
  Bug,
  ArrowRight,
  Cpu,
  Video,
  BookOpen,
} from "lucide-react";

function RiskBadge({ sp }: { sp: SpeciesInfo }) {
  if (sp.isBeneficial) {
    return (
      <Badge className="bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
        Loài có lợi • An toàn
      </Badge>
    );
  }
  if (sp.severity === "critical") {
    return (
      <Badge className="bg-red-500/15 text-red-500 border border-red-500/30">
        Rất nguy hiểm
      </Badge>
    );
  }
  return (
    <Badge className="bg-amber-500/15 text-amber-500 border border-amber-500/30">
      Cảnh báo ({sp.risk})
    </Badge>
  );
}

export default function DashboardPage() {
  const [overview, setOverview] = useState<SystemOverview | null>(null);
  const [species, setSpecies] = useState<SpeciesInfo[]>(FALLBACK_SPECIES);
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { notifications } = useNotifications();

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      const [ov, sp, cams, dets] = await Promise.all([
        fetchSystemOverview(),
        fetchSpeciesCatalog(),
        getCamerasClient(),
        getDetections(),
      ]);
      setOverview(ov);
      setSpecies(sp);
      setCameras(cams);
      setDetections(dets);
      setIsLoading(false);
    };
    load();
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-8rem)]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-9 w-9 animate-spin text-amber-500" />
          <p className="text-sm text-muted-foreground">Đang đồng bộ dữ liệu trại ong &amp; mô hình AI...</p>
        </div>
      </div>
    );
  }

  const criticalCount =
    overview?.stats?.criticalAlerts ??
    detections.filter((d) => d.severity === "critical").length;
  const totalDetections = overview?.stats?.totalDetections ?? detections.length;
  const onlineCams = cameras.filter((c) => c.status === "online").length;

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Trung tâm Điều hành HornetAI v2.0
          </h1>
          <p className="text-muted-foreground text-sm">
            Giám sát thời gian thực đàn ong mật, cảnh báo ong bắp cày xâm lấn và quản trị mô hình YOLO đa loài.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/cameras/live">
            <Button size="sm" className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold gap-1.5">
              <Video className="h-4 w-4" />
              Mở Cam Live AI
            </Button>
          </Link>
          <Link href="/dashboard/ai-model">
            <Button size="sm" variant="outline" className="gap-1.5">
              <Cpu className="h-4 w-4 text-amber-500" />
              Model AI ({overview?.model?.loadedClassCount ?? 3} lớp active)
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/80">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase text-muted-foreground font-medium">Trạm Camera Online</p>
              <p className="text-3xl font-extrabold text-emerald-500 mt-1">
                {onlineCams}/{cameras.length}
              </p>
              <p className="text-xs text-muted-foreground mt-1">Luồng YOLO thời gian thực</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-emerald-500/15 flex items-center justify-center">
              <CameraIcon className="h-5 w-5 text-emerald-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase text-muted-foreground font-medium">Cảnh báo Khẩn cấp</p>
              <p className="text-3xl font-extrabold text-red-500 mt-1">{criticalCount}</p>
              <p className="text-xs text-muted-foreground mt-1">Mức độ Critical (Ong xâm lấn)</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-red-500/15 flex items-center justify-center">
              <ShieldAlert className="h-5 w-5 text-red-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase text-muted-foreground font-medium">Tổng Lượt Nhận diện</p>
              <p className="text-3xl font-extrabold mt-1">{totalDetections}</p>
              <p className="text-xs text-muted-foreground mt-1">
                DB: {overview?.databaseEngine?.toUpperCase() || "MYSQL"}
              </p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-amber-500/15 flex items-center justify-center">
              <History className="h-5 w-5 text-amber-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase text-muted-foreground font-medium">Thông báo Chưa đọc</p>
              <p className="text-3xl font-extrabold text-amber-500 mt-1">{unreadCount}</p>
              <p className="text-xs text-muted-foreground mt-1">Luồng SSE &amp; Telegram Bot</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-amber-500/15 flex items-center justify-center">
              <Bell className="h-5 w-5 text-amber-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* MAIN TABS */}
      <Tabs defaultValue="recent" className="w-full">
        <TabsList>
          <TabsTrigger value="recent">Phát hiện Gần nhất</TabsTrigger>
          <TabsTrigger value="species">Danh mục {species.length} Loài Ong</TabsTrigger>
          <TabsTrigger value="cameras">Trạm Camera ({cameras.length})</TabsTrigger>
        </TabsList>

        {/* RECENT DETECTIONS */}
        <TabsContent value="recent" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg">Nhật ký Nhận diện Mới nhất</CardTitle>
                <CardDescription>
                  Đồng bộ trực tiếp từ cơ sở dữ liệu phát hiện hình ảnh &amp; video stream
                </CardDescription>
              </div>
              <Link href="/dashboard/detection-history">
                <Button variant="outline" size="sm" className="gap-1.5">
                  Xem toàn bộ lịch sử
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {detections.slice(0, 6).map((det) => (
                <div
                  key={det.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border p-3.5 hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-center gap-3.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={det.thumbnail}
                      alt={det.commonName}
                      className="h-14 w-20 rounded-lg object-cover bg-slate-900 border border-border shrink-0"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm">{det.commonName}</span>
                        <Badge
                          className={
                            det.isBeneficial
                              ? "bg-emerald-500/15 text-emerald-500"
                              : det.severity === "critical"
                              ? "bg-red-500/15 text-red-500"
                              : "bg-amber-500/15 text-amber-500"
                          }
                        >
                          {det.confidence}%
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {det.cameraName} • {new Date(det.timestamp).toLocaleString("vi-VN")}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                        {det.actionTaken}
                      </p>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground font-mono shrink-0">
                    {det.temperature}°C • {det.humidity}%
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* DYNAMIC SPECIES TAB */}
        <TabsContent value="species" className="mt-4 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Đồng bộ động từ <code>/api/v1/species</code> (gồm cả ong xâm lấn và ong mật/ong thụ phấn có lợi).
            </p>
            <Link href="/species">
              <Button variant="outline" size="sm" className="gap-1.5">
                <BookOpen className="h-4 w-4" />
                Mở Trang Bách khoa Đầy đủ
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {species.map((sp) => (
              <Card key={sp.key} className="border-border/80 flex flex-col justify-between">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <RiskBadge sp={sp} />
                    <span className="text-xs font-mono text-muted-foreground">{sp.sizeMm}</span>
                  </div>
                  <CardTitle className="text-base">{sp.commonName}</CardTitle>
                  <CardDescription className="italic">{sp.scientificName}</CardDescription>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground space-y-2">
                  <p>{sp.identification}</p>
                  <div className="rounded-lg bg-muted/50 p-2.5 text-foreground">
                    <strong>Giải pháp:</strong> {sp.solution}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* CAMERAS OVERVIEW TAB */}
        <TabsContent value="cameras" className="mt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cameras.map((cam) => (
              <Card key={cam.id} className="overflow-hidden border-border/80">
                <div className="aspect-video bg-slate-950 relative">
                  {cam.status === "online" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={cam.thumbnailUrl}
                      alt={cam.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-500">
                      Offline
                    </div>
                  )}
                  <Badge className="absolute top-2 left-2 bg-emerald-600 text-white text-[10px]">
                    {cam.status.toUpperCase()}
                  </Badge>
                </div>
                <CardContent className="p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{cam.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{cam.location}</p>
                  </div>
                  <Link href={`/dashboard/cameras/live?cam=${encodeURIComponent(cam.id)}`}>
                    <Button size="sm" variant="outline">
                      Live
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
