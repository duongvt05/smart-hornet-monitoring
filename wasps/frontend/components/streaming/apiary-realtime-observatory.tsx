"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  Grid,
  MapPin,
  Radio,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Droplets,
  Upload,
} from "lucide-react";
import { API_V1, resolveMediaUrl } from "@/lib/api-config";
import LiveWebcamDetector, { LiveBoxDetection } from "@/components/streaming/live-webcam-detector";

export interface GardenStation {
  id: string;
  code: string;
  name: string;
  zone: string;
  videoFile: string;
  videoUrl: string;
  mjpegUrl: string;
  habitatNote: string;
  tempC: number;
  humidityPct: number;
  mapX: number;
  mapY: number;
  online: boolean;
  gps?: string;
}

interface StationScanResult {
  stationId: string;
  stationCode: string;
  stationName: string;
  zone: string;
  timestamp: string;
  inferenceMs: number;
  detections: LiveBoxDetection[];
  threatCount: number;
  beneficialCount: number;
  snapshotDataUrl?: string;
  savedToDb?: boolean;
}

export const DEFAULT_GARDEN_STATIONS: GardenStation[] = [
  {
    id: "garden-01",
    code: "CAM-01",
    name: "Khe Cửa Thùng Ong Số 01",
    zone: "Khu A • Dãy Thùng Gỗ Sồi",
    videoFile: "cam2_hive.mp4",
    videoUrl: "/api/v1/garden/video/cam2_hive.mp4",
    mjpegUrl: "/stream/cam2_hive.mp4",
    habitatNote: "Quan sát nội soi từ khe cửa tổ (5.5 mm) hướng ra vườn, theo dõi lưu lượng ong mật ra vào.",
    tempC: 33.8,
    humidityPct: 68,
    mapX: 24,
    mapY: 54,
    online: true,
    gps: "21.0285° N, 105.8542° E",
  },
  {
    id: "garden-02",
    code: "CAM-02",
    name: "Cầu Sáp Mật & Đàn Ong Thợ",
    zone: "Khu B • Khung Cầu Trung Tâm",
    videoFile: "cam3_field.mp4",
    videoUrl: "/api/v1/garden/video/cam3_field.mp4",
    mjpegUrl: "/stream/cam3_field.mp4",
    habitatNote: "Cận cảnh ong bắp cày áp sát thanh cầu gỗ trên bánh sáp mật để săn bắt ong thợ.",
    tempC: 32.4,
    humidityPct: 71,
    mapX: 46,
    mapY: 38,
    online: true,
    gps: "21.0289° N, 105.8548° E",
  },
  {
    id: "garden-03",
    code: "CAM-03",
    name: "Hành Lang Bay Bìa Rừng",
    zone: "Khu C • Vành Đai Phía Bắc",
    videoFile: "cam4.mp4",
    videoUrl: "/api/v1/garden/video/cam4.mp4",
    mjpegUrl: "/stream/cam4.mp4",
    habitatNote: "Ống kính tốc độ cao bắt quỹ đạo bay lơ lửng của ong bắp cày trinh sát từ bìa rừng.",
    tempC: 29.6,
    humidityPct: 76,
    mapX: 72,
    mapY: 24,
    online: true,
    gps: "21.0296° N, 105.8555° E",
  },
  {
    id: "garden-04",
    code: "CAM-04",
    name: "Thềm Đáp Cửa Tổ Khu D",
    zone: "Khu D • Vườn Cây Ăn Quả",
    videoFile: "cam5.mp4",
    videoUrl: "/api/v1/garden/video/cam5.mp4",
    mjpegUrl: "/stream/cam5.mp4",
    habitatNote: "Điểm nóng giao tranh trực tiếp tại thềm đáp khi nhiều cá thể ong bắp cày áp sát miệng thùng.",
    tempC: 31.9,
    humidityPct: 70,
    mapX: 62,
    mapY: 60,
    online: true,
    gps: "21.0281° N, 105.8551° E",
  },
  {
    id: "garden-05",
    code: "CAM-05",
    name: "Thân Cổ Thụ Ven Trại",
    zone: "Khu E • Trạm Trinh Sát Nhựa Cây",
    videoFile: "cam6.mp4",
    videoUrl: "/api/v1/garden/video/cam6.mp4",
    mjpegUrl: "/stream/cam6.mp4",
    habitatNote: "Theo dõi ong bắp cày đậu trên vỏ cây thu nhựa và định vị mùi pheromone tổ ong mật.",
    tempC: 28.8,
    humidityPct: 79,
    mapX: 83,
    mapY: 52,
    online: true,
    gps: "21.0284° N, 105.8561° E",
  },
  {
    id: "garden-06",
    code: "CAM-06",
    name: "Buồng Nhộng & Ô Lục Giác",
    zone: "Khu F • Nội Tổ Sinh Sản",
    videoFile: "cam7.mp4",
    videoUrl: "/api/v1/garden/video/cam7.mp4",
    mjpegUrl: "/stream/cam7.mp4",
    habitatNote: "Ống kính macro kiểm tra sự phát triển của trứng, ấu trùng và mật độ ong non trong ô lăng.",
    tempC: 34.6,
    humidityPct: 64,
    mapX: 35,
    mapY: 74,
    online: true,
    gps: "21.0277° N, 105.8544° E",
  },
  {
    id: "garden-07",
    code: "CAM-07",
    name: "Khối Cầu Nhiệt Phòng Thủ",
    zone: "Khu G • Sân Đáp Trại Nam",
    videoFile: "cam8.mp4",
    videoUrl: "/api/v1/garden/video/cam8.mp4",
    mjpegUrl: "/stream/cam8.mp4",
    habitatNote: "Đàn ong mật quây kín tạo khối cầu nhiệt 46°C (Heat-Balling) chống lại Vespa mandarinia.",
    tempC: 35.2,
    humidityPct: 66,
    mapX: 54,
    mapY: 80,
    online: true,
    gps: "21.0274° N, 105.8549° E",
  },
];

function drawYoloBoxesOnCanvas(
  canvas: HTMLCanvasElement | null,
  containerWidth: number,
  containerHeight: number,
  detections: LiveBoxDetection[],
  showGrid: boolean
) {
  if (!canvas || containerWidth <= 0 || containerHeight <= 0) return;
  canvas.width = containerWidth;
  canvas.height = containerHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, containerWidth, containerHeight);

  if (showGrid) {
    ctx.strokeStyle = "rgba(45, 179, 112, 0.16)";
    ctx.lineWidth = 1;
    const cols = 8;
    const rows = 6;
    for (let i = 1; i < cols; i++) {
      const x = (containerWidth / cols) * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, containerHeight);
      ctx.stroke();
    }
    for (let j = 1; j < rows; j++) {
      const y = (containerHeight / rows) * j;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(containerWidth, y);
      ctx.stroke();
    }
  }

  for (const det of detections) {
    if (!det.bboxNorm) continue;
    const [nx1, ny1, nx2, ny2] = det.bboxNorm;
    const x = nx1 * containerWidth;
    const y = ny1 * containerHeight;
    const w = (nx2 - nx1) * containerWidth;
    const h = (ny2 - ny1) * containerHeight;

    let color = "#F3A516"; // Pollinator Gold / Medium Warning
    let tagBg = "rgba(217, 130, 14, 0.94)";
    if (det.isBeneficial) {
      color = "#2DB370";
      tagBg = "rgba(22, 128, 75, 0.94)";
    } else if (det.severity === "critical" || det.risk === "HIGH") {
      color = "#E34635";
      tagBg = "rgba(196, 46, 32, 0.95)";
    }

    ctx.fillStyle = det.isBeneficial
      ? "rgba(45, 179, 112, 0.12)"
      : "rgba(227, 70, 53, 0.15)";
    ctx.fillRect(x, y, w, h);

    ctx.save();
    ctx.setLineDash([7, 4]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(x, y, w, h);
    ctx.restore();

    const cLen = Math.min(22, Math.max(10, Math.min(w, h) * 0.25));
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2.6;
    const corners: Array<[number, number, number, number]> = [
      [x, y, 1, 1],
      [x + w, y, -1, 1],
      [x, y + h, 1, -1],
      [x + w, y + h, -1, -1],
    ];
    for (const [cx0, cy0, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx0, cy0 + sy * cLen);
      ctx.lineTo(cx0, cy0);
      ctx.lineTo(cx0 + sx * cLen, cy0);
      ctx.stroke();
    }

    const midX = x + w / 2;
    const midY = y + h / 2;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(midX, midY, 5, 0, Math.PI * 2);
    ctx.moveTo(midX - 11, midY);
    ctx.lineTo(midX + 11, midY);
    ctx.moveTo(midX, midY - 11);
    ctx.lineTo(midX, midY + 11);
    ctx.stroke();

    const sci = det.scientificName || det.species.replace(/_/g, " ");
    const coordsText = det.bbox
      ? ` [${Math.round(det.bbox[0])},${Math.round(det.bbox[1])}]`
      : "";
    const label = `${sci} • ${det.confidence}%${coordsText}`;
    ctx.font = "600 12px 'JetBrains Mono', monospace";
    const textW = ctx.measureText(label).width + 14;
    const bannerY = y > 28 ? y - 25 : y + 2;

    ctx.fillStyle = tagBg;
    ctx.fillRect(x, bannerY, textW, 22);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(label, x + 7, bannerY + 15);
  }
}

export default function ApiaryRealtimeObservatory({
  initialStationId = "garden-02",
}: {
  initialStationId?: string;
}) {
  const [stations, setStations] = useState<GardenStation[]>(DEFAULT_GARDEN_STATIONS);
  const [selectedId, setSelectedId] = useState<string>(initialStationId);
  const [mode, setMode] = useState<"garden" | "webcam">("garden");
  const [aiEnabled, setAiEnabled] = useState<boolean>(true);
  const [showTensorGrid, setShowTensorGrid] = useState<boolean>(true);
  const [patrolAll, setPatrolAll] = useState<boolean>(true);
  const [autoSaveThreats, setAutoSaveThreats] = useState<boolean>(false);
  const [confThreshold, setConfThreshold] = useState<number>(0.25);

  const [stationResults, setStationResults] = useState<Record<string, StationScanResult>>({});
  const [scanLogs, setScanLogs] = useState<StationScanResult[]>([]);
  const [currentlyScanningId, setCurrentlyScanningId] = useState<string>(initialStationId);
  const [framesScannedTotal, setFramesScannedTotal] = useState<number>(0);
  const [backendConnected, setBackendConnected] = useState<boolean>(true);
  const [savingSnapshot, setSavingSnapshot] = useState<boolean>(false);
  const [lastSavedNotice, setLastSavedNotice] = useState<string | null>(null);

  const mainVideoRef = useRef<HTMLVideoElement | null>(null);
  const mainOverlayRef = useRef<HTMLCanvasElement | null>(null);
  const tileVideoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const tileCanvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});
  const hiddenCaptureRef = useRef<HTMLCanvasElement | null>(null);
  const lastAutoSaveAtRef = useRef<number>(0);

  const selectedStation =
    stations.find((s) => s.id === selectedId) || stations[0] || DEFAULT_GARDEN_STATIONS[0];

  useEffect(() => {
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

  useEffect(() => {
    const vid = mainVideoRef.current;
    const cvs = mainOverlayRef.current;
    if (!vid || !cvs) return;
    const res = stationResults[selectedStation.id];
    drawYoloBoxesOnCanvas(
      cvs,
      vid.clientWidth || 880,
      vid.clientHeight || 495,
      aiEnabled && res ? res.detections : [],
      aiEnabled && showTensorGrid
    );
  }, [stationResults, selectedStation.id, aiEnabled, showTensorGrid]);

  useEffect(() => {
    for (const st of stations) {
      const vid = tileVideoRefs.current[st.id];
      const cvs = tileCanvasRefs.current[st.id];
      if (!vid || !cvs) continue;
      const res = stationResults[st.id];
      drawYoloBoxesOnCanvas(
        cvs,
        vid.clientWidth || 320,
        vid.clientHeight || 180,
        aiEnabled && res ? res.detections : [],
        false
      );
    }
  }, [stationResults, stations, aiEnabled]);

  const scanVideoElement = useCallback(
    async (station: GardenStation, videoEl: HTMLVideoElement | null, forceSave = false) => {
      if (!videoEl || videoEl.readyState < 2 || videoEl.videoWidth === 0) return;
      const cap = hiddenCaptureRef.current;
      if (!cap) return;

      const targetW = 640;
      const targetH = Math.max(
        360,
        Math.round((videoEl.videoHeight / videoEl.videoWidth) * targetW)
      );
      cap.width = targetW;
      cap.height = targetH;
      const ctx = cap.getContext("2d");
      if (!ctx) return;

      try {
        ctx.drawImage(videoEl, 0, 0, targetW, targetH);
        const dataUrl = cap.toDataURL("image/jpeg", 0.8);
        setCurrentlyScanningId(station.id);

        const now = Date.now();
        const shouldLogEvent =
          forceSave || (autoSaveThreats && now - lastAutoSaveAtRef.current > 8000);

        const resp = await fetch(`${API_V1}/detect/frame`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            image: dataUrl,
            conf: confThreshold,
            cameraId: station.id,
            cameraName: `${station.code} • ${station.name}`,
            location: station.zone,
            logEvent: shouldLogEvent,
          }),
        });

        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const json = await resp.json();
        setBackendConnected(true);
        setFramesScannedTotal((c) => c + 1);

        const detections: LiveBoxDetection[] = json.detections || [];
        const savedNow = Boolean(shouldLogEvent && detections.length > 0);
        if (savedNow) {
          lastAutoSaveAtRef.current = now;
          setLastSavedNotice(
            `Đã lưu phát hiện tại ${station.code} (${new Date().toLocaleTimeString("vi-VN")})`
          );
        }

        const entry: StationScanResult = {
          stationId: station.id,
          stationCode: station.code,
          stationName: station.name,
          zone: station.zone,
          timestamp: new Date().toLocaleTimeString("vi-VN"),
          inferenceMs: json.inferenceMs ?? 46,
          detections,
          threatCount: json.threatCount ?? 0,
          beneficialCount: json.beneficialCount ?? 0,
          snapshotDataUrl: dataUrl,
          savedToDb: savedNow,
        };

        setStationResults((prev) => ({ ...prev, [station.id]: entry }));
        if (detections.length > 0) {
          setScanLogs((prev) => [entry, ...prev].slice(0, 24));
        }
      } catch {
        setBackendConnected(false);
      }
    },
    [confThreshold, autoSaveThreats]
  );

  const handleManualCaptureAndSave = async () => {
    setSavingSnapshot(true);
    await scanVideoElement(selectedStation, mainVideoRef.current, true);
    setSavingSnapshot(false);
  };

  useEffect(() => {
    if (!aiEnabled || mode !== "garden") return;
    let cancelled = false;
    let patrolIdx = 0;

    const loop = async () => {
      let tick = 0;
      while (!cancelled) {
        if (!patrolAll || tick % 2 === 0) {
          await scanVideoElement(selectedStation, mainVideoRef.current, false);
        } else if (stations.length > 0) {
          const targetStation = stations[patrolIdx % stations.length];
          patrolIdx += 1;
          const tileVid =
            targetStation.id === selectedStation.id
              ? mainVideoRef.current
              : tileVideoRefs.current[targetStation.id];
          await scanVideoElement(targetStation, tileVid, false);
        }
        tick += 1;
        await new Promise((r) => setTimeout(r, 270));
      }
    };

    loop();
    return () => {
      cancelled = true;
    };
  }, [aiEnabled, mode, patrolAll, selectedStation, stations, scanVideoElement]);

  const focusedScan = stationResults[selectedStation.id];
  const totalThreatsAcrossGarden = stations.reduce(
    (sum, s) => sum + (stationResults[s.id]?.threatCount ?? 0),
    0
  );
  const totalBeneficialAcrossGarden = stations.reduce(
    (sum, s) => sum + (stationResults[s.id]?.beneficialCount ?? 0),
    0
  );

  return (
    <div className="space-y-6">
      <canvas ref={hiddenCaptureRef} className="hidden" />

      {/* MAJETEWATCH-STYLE CONTROL DECK */}
      <div className="rounded-xl border border-border bg-card p-3.5 md:p-4 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setMode("garden")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold tracking-wide transition-all ${
              mode === "garden"
                ? "bg-[#18432E] text-white shadow-sm ring-1 ring-[#2DB370]/40"
                : "bg-secondary/60 text-foreground hover:bg-secondary"
            }`}
          >
            <Radio className="h-3.5 w-3.5 text-[#F3A516]" />
            LUỒNG CAMERA VƯỜN ONG ({stations.length} ONLINE)
          </button>
          <button
            onClick={() => setMode("webcam")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold tracking-wide transition-all ${
              mode === "webcam"
                ? "bg-[#18432E] text-white shadow-sm ring-1 ring-[#2DB370]/40"
                : "bg-secondary/60 text-foreground hover:bg-secondary"
            }`}
          >
            <Upload className="h-3.5 w-3.5 text-[#2DB370]" />
            WEBCAM TRỰC TIẾP / TẢI ẢNH KIỂM ĐỊNH
          </button>
        </div>

        {mode === "garden" && (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={aiEnabled}
                onChange={(e) => setAiEnabled(e.target.checked)}
                className="accent-[#18432E] h-3.5 w-3.5"
              />
              <Eye className="h-3.5 w-3.5 text-[#2DB370]" />
              <span className="font-semibold">YOLOv8 Overlay</span>
            </label>

            <label className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showTensorGrid}
                onChange={(e) => setShowTensorGrid(e.target.checked)}
                className="accent-[#18432E] h-3.5 w-3.5"
              />
              <Grid className="h-3.5 w-3.5 text-[#F3A516]" />
              <span>Tensor Grid</span>
            </label>

            <label className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={patrolAll}
                onChange={(e) => setPatrolAll(e.target.checked)}
                className="accent-[#18432E] h-3.5 w-3.5"
              />
              <Radar className="h-3.5 w-3.5 text-[#2DB370]" />
              <span>Quét tuần tra 7 trạm</span>
            </label>

            <label className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoSaveThreats}
                onChange={(e) => setAutoSaveThreats(e.target.checked)}
                className="accent-[#E34635] h-3.5 w-3.5"
              />
              <Database className="h-3.5 w-3.5 text-[#E34635]" />
              <span>Tự lưu phát hiện</span>
            </label>

            <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5">
              <span className="font-mono text-[11px] text-muted-foreground">
                Conf: <strong className="text-foreground">{Math.round(confThreshold * 100)}%</strong>
              </span>
              <input
                type="range"
                min={0.15}
                max={0.75}
                step={0.05}
                value={confThreshold}
                onChange={(e) => setConfThreshold(parseFloat(e.target.value))}
                className="w-20 accent-[#F3A516] cursor-pointer"
              />
            </div>
          </div>
        )}
      </div>

      {!backendConnected && mode === "garden" && (
        <div className="rounded-xl border border-[#E34635]/40 bg-[#E34635]/10 px-4 py-3 text-xs text-[#E34635] font-mono">
          [CẢNH BÁO KẾT NỐI]: Backend Flask YOLOv8 (http://localhost:5000) chưa bật. Chạy `python app.py` trong `wasps/backend` để phát luồng H.264 và suy luận YOLOv8 thời gian thực.
        </div>
      )}

      {mode === "webcam" ? (
        <LiveWebcamDetector defaultTab="webcam" />
      ) : (
        <>
          {/* MAJETEWATCH CORE SPLIT: LARGE CENTRAL CAMERA (8 COLS) + YOLOv8 RESULTS PANEL ON RIGHT (4 COLS) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* CENTER-LEFT (8 COLS): LARGE LIVE CAMERA FEED */}
            <div className="xl:col-span-8 rounded-xl border border-border bg-card overflow-hidden shadow-sm">
              {/* Camera Header Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 bg-[#0D1F17] text-white">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-[#2DB370]/20 border border-[#2DB370]/50 px-2.5 py-1 font-mono text-xs font-bold text-[#2DB370]">
                    <span className="h-2 w-2 rounded-full bg-[#2DB370] animate-ping" />
                    {selectedStation.code}
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display text-base sm:text-lg font-bold truncate">
                      {selectedStation.name}
                    </h2>
                    <p className="text-[11px] text-emerald-200/75 font-mono truncate">
                      {selectedStation.zone} • {selectedStation.gps || "21.0285° N, 105.8542° E"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs">
                  <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1">
                    <Thermometer className="h-3.5 w-3.5 text-[#F3A516]" />
                    {selectedStation.tempC}°C
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1">
                    <Droplets className="h-3.5 w-3.5 text-sky-400" />
                    {selectedStation.humidityPct}%
                  </span>
                  <button
                    onClick={handleManualCaptureAndSave}
                    disabled={savingSnapshot}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#F3A516] px-3 py-1 font-sans text-xs font-bold text-[#0D1F17] hover:bg-[#f7b438] disabled:opacity-60 transition-colors"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    {savingSnapshot ? "Đang lưu..." : "Chụp & Lưu CSDL"}
                  </button>
                </div>
              </div>

              {/* Large 16:9 Live Video + YOLOv8 Canvas Overlay */}
              <div className="relative aspect-video w-full bg-[#07110C] overflow-hidden">
                <video
                  key={selectedStation.videoFile}
                  ref={mainVideoRef}
                  src={resolveMediaUrl(selectedStation.videoUrl)}
                  crossOrigin="anonymous"
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />

                {aiEnabled && (
                  <div className="pointer-events-none absolute left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#2DB370] to-transparent shadow-[0_0_14px_#2DB370] ai-scan-beam" />
                )}

                <canvas
                  ref={mainOverlayRef}
                  className="pointer-events-none absolute inset-0 h-full w-full"
                />

                {/* Top-Left Live HUD */}
                <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  <span className="rounded-md bg-black/75 text-white px-2.5 py-1 border border-white/15 flex items-center gap-2 backdrop-blur-sm">
                    <span className="h-2 w-2 rounded-full bg-[#E34635] animate-pulse" />
                    LIVE 30FPS H.264
                  </span>
                  {aiEnabled && (
                    <span className="rounded-md bg-black/75 text-[#F3A516] px-2.5 py-1 border border-[#F3A516]/30 backdrop-blur-sm">
                      YOLOv8 DUAL-EXPERT • {focusedScan ? `${focusedScan.inferenceMs} ms` : "SCANNING"} • {framesScannedTotal} FRAMES
                    </span>
                  )}
                </div>

                {/* Bottom Detection Status Banner */}
                {aiEnabled && focusedScan && (
                  <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/80 text-white px-3.5 py-2 border border-white/15 font-mono text-xs backdrop-blur-sm">
                    <div className="flex items-center gap-2">
                      {focusedScan.threatCount > 0 ? (
                        <>
                          <ShieldAlert className="h-4 w-4 text-[#E34635] shrink-0" />
                          <strong className="text-[#FF7A6B]">
                            CẢNH BÁO: PHÁT HIỆN {focusedScan.threatCount} ONG BẮP CÀY TẠI {selectedStation.code}
                          </strong>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-4 w-4 text-[#2DB370] shrink-0" />
                          <span className="text-emerald-300">
                            AN TOÀN — KHÔNG PHÁT HIỆN ONG BẮP CÀY XÂM LẤN ({focusedScan.beneficialCount} ONG THỤ PHẤN)
                          </span>
                        </>
                      )}
                    </div>
                    <span className="text-slate-300 text-[11px]">
                      {focusedScan.timestamp}
                    </span>
                  </div>
                )}
              </div>

              {/* Camera Habitat Footer + Quick Switch Pills */}
              <div className="border-t border-border px-4 py-3 bg-secondary/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  <strong className="text-foreground">Mô tả góc máy:</strong> {selectedStation.habitatNote}
                </p>
                {lastSavedNotice && (
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/15 px-2.5 py-1 text-[11px] font-mono text-emerald-700 dark:text-emerald-300 shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {lastSavedNotice}
                  </span>
                )}
              </div>
            </div>

            {/* RIGHT PANEL (4 COLS): MAJETEWATCH YOLOv8 LIVE DETECTION RESULTS */}
            <div className="xl:col-span-4 space-y-4">
              {/* 1. YOLOv8 Active Frame Analysis Card */}
              <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
                <div className="bg-[#0D1F17] text-white px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Cpu className="h-4 w-4 text-[#F3A516]" />
                    <h3 className="font-display text-sm font-bold tracking-wide uppercase">
                      Kết Quả YOLOv8 Trực Tiếp
                    </h3>
                  </div>
                  <span className="rounded bg-[#1A3B2B] px-2 py-0.5 font-mono text-[10px] text-[#2DB370] border border-[#2DB370]/30">
                    7-SPECIES MODEL
                  </span>
                </div>

                {/* Summary Counters */}
                <div className="grid grid-cols-3 divide-x divide-border border-b border-border bg-secondary/25 text-center">
                  <div className="py-2.5 px-2">
                    <p className="font-mono text-[10px] uppercase text-muted-foreground">Đe dọa (Toàn vườn)</p>
                    <p className="font-display text-xl font-bold text-[#E34635]">
                      {totalThreatsAcrossGarden}
                    </p>
                  </div>
                  <div className="py-2.5 px-2">
                    <p className="font-mono text-[10px] uppercase text-muted-foreground">Ong thụ phấn</p>
                    <p className="font-display text-xl font-bold text-[#2DB370]">
                      {totalBeneficialAcrossGarden}
                    </p>
                  </div>
                  <div className="py-2.5 px-2">
                    <p className="font-mono text-[10px] uppercase text-muted-foreground">Độ trễ AI</p>
                    <p className="font-display text-xl font-bold text-foreground">
                      {focusedScan?.inferenceMs ?? 48}
                      <span className="text-xs font-mono font-normal text-muted-foreground">ms</span>
                    </p>
                  </div>
                </div>

                {/* Current Frame Objects List */}
                <div className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-muted-foreground">
                      Đối tượng trên {selectedStation.code}:
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {focusedScan?.detections?.length ?? 0} bounding box
                    </span>
                  </div>

                  {!focusedScan || focusedScan.detections.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border bg-background/60 p-4 text-center text-xs text-muted-foreground">
                      Khung hình hiện tại trên <strong>{selectedStation.code}</strong> chưa xuất hiện mục tiêu vượt ngưỡng {Math.round(confThreshold * 100)}%.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {focusedScan.detections.map((det, idx) => (
                        <div
                          key={idx}
                          className={`rounded-lg border p-3 text-xs space-y-1.5 ${
                            det.isBeneficial
                              ? "border-[#2DB370]/40 bg-[#2DB370]/5"
                              : det.severity === "critical"
                              ? "border-[#E34635]/45 bg-[#E34635]/5"
                              : "border-[#F3A516]/45 bg-[#F3A516]/5"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-sm italic">
                              {det.scientificName || det.species.replace(/_/g, " ")}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold text-white ${
                                det.isBeneficial
                                  ? "bg-[#2DB370]"
                                  : det.severity === "critical"
                                  ? "bg-[#E34635]"
                                  : "bg-[#D9820E]"
                              }`}
                            >
                              {det.confidence}%
                            </span>
                          </div>
                          <p className="text-muted-foreground font-medium">{det.commonName}</p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-[10px] text-muted-foreground border-t border-border/60">
                            <span>
                              BBox:{" "}
                              {det.bbox
                                ? `[${det.bbox.map((v) => Math.round(v)).join(", ")}]`
                                : "Chuẩn hóa 640px"}
                            </span>
                            <span className="uppercase font-semibold">
                              {det.isBeneficial ? "BẢO VỆ (SAFE)" : `RỦI RO: ${det.risk}`}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 2. MajeteWatch Sighting Capture Stream (Saved Images + Timestamp + Location + Species) */}
              <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
                <div className="border-b border-border px-4 py-3 flex items-center justify-between bg-secondary/35">
                  <div>
                    <h3 className="font-display text-sm font-bold">
                      Nhật Ký Khung Hình Phát Hiện
                    </h3>
                    <p className="text-[11px] text-muted-foreground">
                      Tự động trích xuất ảnh, tọa độ, thời gian &amp; loài
                    </p>
                  </div>
                  <Link
                    href="/alerts"
                    className="text-[11px] font-semibold text-primary hover:underline"
                  >
                    Xem tất cả →
                  </Link>
                </div>

                {scanLogs.length === 0 ? (
                  <div className="p-6 text-center text-xs text-muted-foreground font-mono">
                    Đang tuần tra 7 luồng camera... Hình ảnh phát hiện sẽ xuất hiện tại đây ngay khi YOLOv8 khóa mục tiêu.
                  </div>
                ) : (
                  <div className="divide-y divide-border max-h-[340px] overflow-y-auto">
                    {scanLogs.map((log, i) => (
                      <div
                        key={`${log.stationId}-${log.timestamp}-${i}`}
                        onClick={() => setSelectedId(log.stationId)}
                        className="cursor-pointer p-3 hover:bg-secondary/40 transition-colors flex gap-3 items-start"
                      >
                        {log.snapshotDataUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={log.snapshotDataUrl}
                            alt={log.stationName}
                            className="h-14 w-20 rounded-md object-cover border border-border shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                            <span className="rounded bg-[#18432E] text-white px-1.5 py-0.5 font-bold">
                              {log.stationCode}
                            </span>
                            <span className="text-muted-foreground">
                              {log.timestamp} • {log.inferenceMs}ms
                            </span>
                          </div>

                          {log.detections.slice(0, 2).map((d, k) => (
                            <div key={k} className="flex items-center justify-between gap-1 text-xs">
                              <span
                                className={`font-semibold truncate ${
                                  d.isBeneficial
                                    ? "text-[#1E8E54] dark:text-[#2DB370]"
                                    : "text-[#E34635]"
                                }`}
                              >
                                {d.scientificName || d.species.replace(/_/g, " ")}
                              </span>
                              <span className="font-mono text-[11px] font-bold shrink-0">
                                {d.confidence}%
                              </span>
                            </div>
                          ))}

                          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {log.zone}
                            </span>
                            {log.savedToDb && (
                              <span className="text-emerald-600 font-mono font-semibold">
                                ĐÃ LƯU DB
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* MULTI-CAMERA GRID (FAUNAVISION + MAJETEWATCH CAMERA MANAGEMENT STRIP) */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-xl font-bold flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-[#F3A516]" />
                  Mạng Lưới {stations.length} Camera Trạm Ong Thời Gian Thực
                </h3>
                <p className="text-xs text-muted-foreground">
                  Nhấp vào bất kỳ camera nào để chuyển lên màn hình phân tích YOLOv8 trung tâm.
                </p>
              </div>
              <Link
                href="/map"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
              >
                <MapPin className="h-3.5 w-3.5" />
                Xem vị trí 7 camera trên Bản đồ Sinh thái →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
              {stations.map((st) => {
                const isSelected = st.id === selectedStation.id;
                const isScanningThis = currentlyScanningId === st.id && aiEnabled;
                const stScan = stationResults[st.id];
                const hasThreat = (stScan?.threatCount ?? 0) > 0;

                return (
                  <div
                    key={st.id}
                    onClick={() => setSelectedId(st.id)}
                    className={`group cursor-pointer rounded-xl border bg-card overflow-hidden transition-all ${
                      isSelected
                        ? "border-[#F3A516] ring-2 ring-[#F3A516]/35 shadow-md"
                        : hasThreat
                        ? "border-[#E34635] ring-1 ring-[#E34635]/30"
                        : "border-border hover:border-primary/60"
                    }`}
                  >
                    <div className="relative aspect-video bg-[#07110C] overflow-hidden">
                      <video
                        ref={(el) => {
                          tileVideoRefs.current[st.id] = el;
                        }}
                        src={resolveMediaUrl(st.videoUrl)}
                        crossOrigin="anonymous"
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="h-full w-full object-cover"
                      />
                      <canvas
                        ref={(el) => {
                          tileCanvasRefs.current[st.id] = el;
                        }}
                        className="pointer-events-none absolute inset-0 h-full w-full"
                      />

                      <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between font-mono text-[9px]">
                        <span className="rounded bg-black/75 text-white px-1.5 py-0.5 font-bold">
                          {st.code}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-bold ${
                            hasThreat
                              ? "bg-[#E34635] text-white"
                              : isScanningThis
                              ? "bg-[#F3A516] text-[#0D1F17]"
                              : "bg-[#2DB370]/90 text-[#07150E]"
                          }`}
                        >
                          {hasThreat ? "ALERT" : isScanningThis ? "SCAN" : "ONLINE"}
                        </span>
                      </div>
                    </div>

                    <div className="p-2.5 space-y-1">
                      <p className="font-display text-xs font-bold truncate">{st.name}</p>
                      <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground">
                        <span>{st.tempC}°C</span>
                        <span>{st.humidityPct}%RH</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
