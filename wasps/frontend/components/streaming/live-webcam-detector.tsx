"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Upload,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Loader2,
  Activity,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { API_BASE, API_V1, resolveMediaUrl } from "@/lib/api-config";

export interface LiveBoxDetection {
  species: string;
  scientificName?: string;
  commonName: string;
  confidence: number;
  risk: string;
  severity: "critical" | "warning" | "info";
  isBeneficial?: boolean;
  description: string;
  solution: string;
  actionTaken: string;
  bbox?: [number, number, number, number] | null;
  bboxNorm?: [number, number, number, number] | null;
}

interface FrameResult {
  frameWidth: number;
  frameHeight: number;
  inferenceMs: number;
  count: number;
  threatCount: number;
  beneficialCount: number;
  overallSeverity: "critical" | "warning" | "info";
  dominantCommonName?: string | null;
  recommendedAction?: string;
  detections: LiveBoxDetection[];
  annotatedUrl?: string;
  thumbnail?: string;
}

export default function LiveWebcamDetector({ defaultTab = "webcam" }: { defaultTab?: "webcam" | "upload" }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(false);

  const [webcamActive, setWebcamActive] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [confThreshold, setConfThreshold] = useState(0.35);
  const [liveResult, setLiveResult] = useState<FrameResult | null>(null);
  const [fps, setFps] = useState(0);

  // Upload test state
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<FrameResult | null>(null);

  const drawBoxes = useCallback((dets: LiveBoxDetection[]) => {
    const canvas = overlayRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const cw = video.clientWidth || 640;
    const ch = video.clientHeight || 360;
    canvas.width = cw;
    canvas.height = ch;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, cw, ch);

    for (const d of dets) {
      if (!d.bboxNorm) continue;
      const [nx1, ny1, nx2, ny2] = d.bboxNorm;
      const x = nx1 * cw;
      const y = ny1 * ch;
      const w = (nx2 - nx1) * cw;
      const h = (ny2 - ny1) * ch;

      let stroke = "#38bdf8";
      if (d.isBeneficial) stroke = "#10b981";
      else if (d.severity === "critical") stroke = "#ef4444";
      else if (d.severity === "warning") stroke = "#f59e0b";

      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);

      const label = `${d.scientificName || d.species} (${d.confidence}%)`;
      ctx.font = "bold 13px sans-serif";
      const tw = ctx.measureText(label).width + 14;
      const ly = Math.max(24, y);
      ctx.fillStyle = stroke;
      ctx.fillRect(x, ly - 24, tw, 24);
      ctx.fillStyle = "#080c14";
      ctx.fillText(label, x + 7, ly - 7);
    }
  }, []);

  const stopWebcam = useCallback(() => {
    activeRef.current = false;
    setWebcamActive(false);
    const video = videoRef.current;
    if (video && video.srcObject) {
      const stream = video.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    }
    const canvas = overlayRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, []);

  useEffect(() => {
    return () => {
      stopWebcam();
    };
  }, [stopWebcam]);

  const startWebcam = async () => {
    setWebcamError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 960 }, height: { ideal: 540 }, facingMode: "environment" },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      activeRef.current = true;
      setWebcamActive(true);
      runInferenceLoop();
    } catch (err: any) {
      setWebcamError(
        err?.message || "Không thể truy cập Webcam. Hãy cấp quyền Camera trên trình duyệt hoặc dùng tab Tải ảnh kiểm định."
      );
    }
  };

  const runInferenceLoop = async () => {
    while (activeRef.current) {
      const tStart = performance.now();
      const video = videoRef.current;
      const cap = captureCanvasRef.current;

      if (video && cap && video.readyState >= 2 && video.videoWidth > 0) {
        const targetW = 640;
        const targetH = Math.round((video.videoHeight / video.videoWidth) * targetW);
        cap.width = targetW;
        cap.height = targetH;
        const cctx = cap.getContext("2d");
        if (cctx) {
          cctx.drawImage(video, 0, 0, targetW, targetH);
          const dataUrl = cap.toDataURL("image/jpeg", 0.78);
          try {
            const res = await fetch(`${API_V1}/detect/frame`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                image: dataUrl,
                conf: confThreshold,
                cameraId: "webcam-browser",
                cameraName: "Webcam Trực Tiếp AI",
                location: "Trạm Thử Nghiệm Trực Tuyến",
                logEvent: true,
              }),
            });
            if (res.ok && activeRef.current) {
              const json: FrameResult = await res.json();
              setLiveResult(json);
              drawBoxes(json.detections || []);
              const dt = performance.now() - tStart;
              setFps(Math.max(1, Math.round(1000 / Math.max(dt, 60))));
            }
          } catch {
            // Backend tạm bận -> tiếp tục vòng lặp mượt mà
          }
        }
      }
      await new Promise((r) => setTimeout(r, 140));
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);

    try {
      const form = new FormData();
      form.append("image", file);
      form.append("conf", String(confThreshold));
      form.append("cameraId", "ai-lab-upload");
      form.append("cameraName", "Phòng Kiểm Định Ảnh AI");
      form.append("location", "Web AI Inspector");

      const res = await fetch(`${API_BASE}/detect`, {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setUploadResult(data);
    } catch (err: any) {
      setUploadError(err?.message || "Không kết nối được máy chủ AI (http://localhost:5000).");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card p-3.5">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-5 w-5 text-amber-500" />
          <span className="text-sm font-medium">
            Ngưỡng độ tin cậy AI (Confidence):{" "}
            <strong className="text-amber-500">{Math.round(confThreshold * 100)}%</strong>
          </span>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-64">
          <span className="text-xs text-muted-foreground">20%</span>
          <input
            type="range"
            min={0.2}
            max={0.85}
            step={0.05}
            value={confThreshold}
            onChange={(e) => setConfThreshold(parseFloat(e.target.value))}
            className="w-full accent-amber-500 cursor-pointer"
          />
          <span className="text-xs text-muted-foreground">85%</span>
        </div>
      </div>

      <Tabs defaultValue={defaultTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="webcam" className="gap-2">
            <Camera className="h-4 w-4" />
            Webcam Live AI (Thời gian thực)
          </TabsTrigger>
          <TabsTrigger value="upload" className="gap-2">
            <Upload className="h-4 w-4" />
            Tải Ảnh Kiểm Định Bounding Box
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: REALTIME BROWSER WEBCAM */}
        <TabsContent value="webcam" className="mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2 overflow-hidden border-border/80">
              <div className="relative aspect-video bg-slate-950 flex items-center justify-center">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${webcamActive ? "block" : "hidden"}`}
                />
                <canvas
                  ref={overlayRef}
                  className={`pointer-events-none absolute inset-0 h-full w-full ${webcamActive ? "block" : "hidden"}`}
                />
                <canvas ref={captureCanvasRef} className="hidden" />

                {!webcamActive && (
                  <div className="flex flex-col items-center text-center p-6 max-w-md space-y-4">
                    <div className="h-16 w-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
                      <Camera className="h-8 w-8 text-amber-500" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-white">Nhận diện Ong qua Webcam Trực tiếp</h3>
                      <p className="text-sm text-slate-400 mt-1">
                        Khung hình từ camera của bạn được đẩy qua mô hình YOLO đã huấn luyện để khoanh vùng và phân biệt ong bắp cày xâm lấn với ong mật an toàn.
                      </p>
                    </div>
                    {webcamError && (
                      <p className="text-xs text-red-400 bg-red-950/60 border border-red-500/30 rounded-lg px-3 py-2">
                        {webcamError}
                      </p>
                    )}
                    <Button onClick={startWebcam} className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold gap-2">
                      <Camera className="h-4 w-4" />
                      Bật Webcam AI Ngay
                    </Button>
                  </div>
                )}

                {webcamActive && (
                  <>
                    <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
                      <Badge className="bg-emerald-600 text-white gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                        LIVE YOLO
                      </Badge>
                      {liveResult && (
                        <Badge variant="outline" className="bg-black/70 text-slate-100 border-slate-700">
                          {liveResult.inferenceMs} ms • ~{fps} FPS
                        </Badge>
                      )}
                    </div>
                    <div className="absolute bottom-3 right-3">
                      <Button size="sm" variant="destructive" onClick={stopWebcam} className="gap-1.5">
                        <CameraOff className="h-4 w-4" />
                        Tắt Webcam
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </Card>

            <Card className="border-border/80 flex flex-col">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Activity className="h-4 w-4 text-amber-500" />
                  Kết quả Phân tích Tức thì
                </CardTitle>
                <CardDescription>Tự động phân loại Mối đe dọa &amp; Ong mật bảo vệ</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 flex-1">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-red-500/25 bg-red-500/10 p-3">
                    <p className="text-xs text-muted-foreground">Ong xâm lấn / Đe dọa</p>
                    <p className="text-2xl font-bold text-red-500">{liveResult?.threatCount ?? 0}</p>
                  </div>
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3">
                    <p className="text-xs text-muted-foreground">Ong mật / Thụ phấn</p>
                    <p className="text-2xl font-bold text-emerald-500">{liveResult?.beneficialCount ?? 0}</p>
                  </div>
                </div>

                {liveResult && liveResult.detections.length > 0 ? (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {liveResult.detections.map((det, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-border p-2.5 bg-muted/30 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm">{det.commonName}</span>
                          <Badge
                            className={
                              det.isBeneficial
                                ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                                : det.severity === "critical"
                                ? "bg-red-500/20 text-red-400 border-red-500/40"
                                : "bg-amber-500/20 text-amber-400 border-amber-500/40"
                            }
                          >
                            {det.confidence}%
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{det.solution}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                    {webcamActive
                      ? "Đang quét khung hình... Đưa hình ảnh ong bắp cày hoặc ong mật vào trước ống kính để kiểm chứng."
                      : "Bật Webcam để bắt đầu nhận diện thời gian thực."}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 2: IMAGE UPLOAD BOUNDING-BOX INSPECTOR */}
        <TabsContent value="upload" className="mt-4">
          <Card className="border-border/80">
            <CardHeader>
              <CardTitle className="text-lg">Kiểm định Ảnh Tĩnh với Mô hình YOLO Đang Nạp</CardTitle>
              <CardDescription>
                Tải lên ảnh chụp thực tế để hệ thống vẽ khung Bounding Box, đo độ tin cậy từng cá thể và đề xuất biện pháp bảo vệ tổ ong.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <label className="flex flex-col items-center justify-center w-full h-36 border-2 border-dashed border-amber-500/40 hover:border-amber-500 rounded-xl bg-amber-500/5 cursor-pointer transition-colors">
                <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center px-4">
                  {uploading ? (
                    <>
                      <Loader2 className="w-8 h-8 mb-2 text-amber-500 animate-spin" />
                      <p className="text-sm font-medium">Đang chạy suy luận YOLO và vẽ hộp nhận diện...</p>
                    </>
                  ) : (
                    <>
                      <Upload className="w-8 h-8 mb-2 text-amber-500" />
                      <p className="text-sm font-semibold">Nhấp để chọn ảnh ong (.jpg, .png, .webp)</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Ảnh kết quả sẽ được lưu đối chứng tại Backend &amp; khoanh vùng tự động
                      </p>
                    </>
                  )}
                </div>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageUpload}
                  disabled={uploading}
                />
              </label>

              {uploadError && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">
                  {uploadError}
                </div>
              )}

              {uploadResult && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">Ảnh AI Khoanh Vùng (Bounding Boxes)</span>
                      <Badge variant="outline">{uploadResult.inferenceMs} ms</Badge>
                    </div>
                    <div className="rounded-xl overflow-hidden border border-border bg-black aspect-video flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolveMediaUrl(uploadResult.annotatedUrl || uploadResult.thumbnail)}
                        alt="AI Annotated Result"
                        className="max-h-[420px] w-full object-contain"
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">
                        Báo cáo Nhận diện ({uploadResult.count} cá thể)
                      </span>
                      <div className="flex gap-2">
                        <Badge className="bg-red-500/20 text-red-400 border border-red-500/30">
                          Đe dọa: {uploadResult.threatCount ?? 0}
                        </Badge>
                        <Badge className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                          Có lợi: {uploadResult.beneficialCount ?? 0}
                        </Badge>
                      </div>
                    </div>

                    {uploadResult.detections.length === 0 ? (
                      <div className="rounded-xl border border-border p-5 text-sm text-muted-foreground flex items-center gap-2.5">
                        <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                        Không phát hiện cá thể ong nào vượt ngưỡng tin cậy {Math.round(confThreshold * 100)}%. Bạn có thể kéo thanh ngưỡng thấp xuống để quét nhạy hơn.
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                        {uploadResult.detections.map((d, i) => (
                          <div key={i} className="rounded-xl border border-border bg-muted/30 p-3.5 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                {d.isBeneficial ? (
                                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                ) : d.severity === "critical" ? (
                                  <ShieldAlert className="h-4 w-4 text-red-500" />
                                ) : (
                                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                                )}
                                <span className="font-semibold text-sm">{d.commonName}</span>
                              </div>
                              <Badge variant="secondary">{d.confidence}%</Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">{d.description}</p>
                            <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 px-2.5 py-1.5 text-xs">
                              <strong>Khuyến nghị:</strong> {d.solution}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
