"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Upload, Loader2, X } from "lucide-react";
import { API_BASE, API_V1, resolveMediaUrl } from "@/lib/api-config";
import { cn } from "@/lib/utils";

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
  detections: LiveBoxDetection[];
  annotatedUrl?: string;
  thumbnail?: string;
  loggedEventId?: string | null;
}

/** Một mốc trong video có phát hiện côn trùng. */
interface VideoHit {
  time: number;
  snapshot: string;
  detections: LiveBoxDetection[];
  threatCount: number;
  saved: boolean;
}

const MAX_VIDEO_MB = 500;

function toneOf(d: LiveBoxDetection) {
  if (d.isBeneficial) return "#18794E";
  if (d.severity === "critical") return "#B42318";
  return "#B54708";
}

function canvasTone(d: LiveBoxDetection) {
  if (d.isBeneficial) return "#2DAA5F";
  if (d.severity === "critical") return "#DA3A2A";
  return "#F0B43A";
}

function formatClock(sec: number) {
  if (!Number.isFinite(sec)) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function speciesLabel(d: LiveBoxDetection) {
  return d.scientificName || d.species.replace(/_/g, " ");
}

/**
 * Vẽ khung nhận diện lên canvas phủ trên video. Video hiển thị kiểu object-contain
 * nên phải tính phần viền đen (letterbox) để khung khớp đúng vị trí con ong.
 */
function drawBoxesOnVideo(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  dets: LiveBoxDetection[]
) {
  const cw = video.clientWidth;
  const ch = video.clientHeight;
  if (!cw || !ch) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = cw * dpr;
  canvas.height = ch * dpr;
  canvas.style.width = `${cw}px`;
  canvas.style.height = `${ch}px`;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cw, ch);

  const vw = video.videoWidth || cw;
  const vh = video.videoHeight || ch;
  const scale = Math.min(cw / vw, ch / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  const ox = (cw - dw) / 2;
  const oy = (ch - dh) / 2;

  for (const d of dets) {
    if (!d.bboxNorm) continue;
    const [nx1, ny1, nx2, ny2] = d.bboxNorm;
    const x = ox + nx1 * dw;
    const y = oy + ny1 * dh;
    const w = (nx2 - nx1) * dw;
    const h = (ny2 - ny1) * dh;
    const color = canvasTone(d);

    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, w, h);

    const label = `${speciesLabel(d)} · ${d.confidence}%`;
    ctx.font = "600 13px 'Be Vietnam Pro', system-ui, sans-serif";
    const tw = ctx.measureText(label).width + 12;
    const ly = y > 24 ? y - 22 : y + h;
    ctx.fillStyle = color;
    ctx.fillRect(x - 1, ly, tw, 22);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(label, x + 5, ly + 15);
  }
}

function clearCanvas(canvas: HTMLCanvasElement | null) {
  const ctx = canvas?.getContext("2d");
  if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
}

export default function UploadDetector() {
  const [tab, setTab] = useState<"video" | "image">("video");
  const [confThreshold, setConfThreshold] = useState(0.35);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex gap-6 text-[15px]">
          {[
            { id: "video" as const, label: "Video" },
            { id: "image" as const, label: "Ảnh" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "pb-2 border-b-2 transition-colors",
                tab === t.id
                  ? "border-[#E8A317] font-semibold"
                  : "border-transparent text-foreground/65 hover:text-foreground"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <label className="inline-flex items-center gap-2 text-sm">
          Ngưỡng tin cậy
          <input
            type="range"
            min={0.2}
            max={0.85}
            step={0.05}
            value={confThreshold}
            onChange={(e) => setConfThreshold(parseFloat(e.target.value))}
            className="w-28 accent-[#E8A317] cursor-pointer"
          />
          <span className="w-9 tabular-nums font-medium">{Math.round(confThreshold * 100)}%</span>
        </label>
      </div>

      {tab === "video" ? (
        <VideoUploadPanel confThreshold={confThreshold} />
      ) : (
        <ImageUploadPanel confThreshold={confThreshold} />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* VIDEO                                                               */
/* ------------------------------------------------------------------ */

function VideoUploadPanel({ confThreshold }: { confThreshold: number }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const captureRef = useRef<HTMLCanvasElement | null>(null);
  const scanningRef = useRef(false);
  const confRef = useRef(confThreshold);
  const saveRef = useRef(false);
  const lastDetsRef = useRef<LiveBoxDetection[]>([]);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [saveThreats, setSaveThreats] = useState(false);
  const [current, setCurrent] = useState<FrameResult | null>(null);
  const [hits, setHits] = useState<VideoHit[]>([]);
  const [framesScanned, setFramesScanned] = useState(0);
  const [duration, setDuration] = useState(0);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    confRef.current = confThreshold;
  }, [confThreshold]);
  useEffect(() => {
    saveRef.current = saveThreats;
  }, [saveThreats]);

  // Giải phóng URL tạm của video khi đổi video hoặc rời trang
  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  useEffect(() => {
    return () => {
      scanningRef.current = false;
    };
  }, []);

  // Vẽ lại khung khi đổi kích thước cửa sổ
  useEffect(() => {
    const onResize = () => {
      if (overlayRef.current && videoRef.current) {
        drawBoxesOnVideo(overlayRef.current, videoRef.current, lastDetsRef.current);
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const resetResults = () => {
    setCurrent(null);
    setHits([]);
    setFramesScanned(0);
    setScanError(null);
    lastDetsRef.current = [];
    clearCanvas(overlayRef.current);
  };

  const loadFile = (file: File | undefined | null) => {
    if (!file) return;
    setFileError(null);
    if (!file.type.startsWith("video/")) {
      setFileError("Tệp này không phải video. Hãy chọn tệp .mp4, .mov hoặc .webm.");
      return;
    }
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
      setFileError(`Video lớn hơn ${MAX_VIDEO_MB} MB. Hãy cắt ngắn hoặc nén video trước.`);
      return;
    }
    scanningRef.current = false;
    resetResults();
    setFileName(file.name);
    setVideoUrl(URL.createObjectURL(file));
  };

  const removeVideo = () => {
    scanningRef.current = false;
    videoRef.current?.pause();
    resetResults();
    setVideoUrl(null);
    setFileName("");
    setDuration(0);
  };

  const scanLoop = useCallback(async () => {
    while (scanningRef.current) {
      const video = videoRef.current;
      const cap = captureRef.current;
      if (!video || !cap || video.paused || video.ended) break;

      if (video.readyState >= 2 && video.videoWidth > 0) {
        const time = video.currentTime;
        const targetW = 640;
        const targetH = Math.round((video.videoHeight / video.videoWidth) * targetW);
        cap.width = targetW;
        cap.height = targetH;
        const cctx = cap.getContext("2d");
        if (cctx) {
          cctx.drawImage(video, 0, 0, targetW, targetH);
          const dataUrl = cap.toDataURL("image/jpeg", 0.8);
          try {
            const res = await fetch(`${API_V1}/detect/frame`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                image: dataUrl,
                conf: confRef.current,
                cameraId: "video-upload",
                cameraName: "Video tải lên",
                location: "Video do người dùng tải lên",
                logEvent: saveRef.current,
              }),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json: FrameResult = await res.json();
            if (!scanningRef.current) break;

            setScanError(null);
            setCurrent(json);
            setFramesScanned((n) => n + 1);
            const dets = json.detections || [];
            lastDetsRef.current = dets;
            if (overlayRef.current && videoRef.current) {
              drawBoxesOnVideo(overlayRef.current, videoRef.current, dets);
            }

            if (dets.length > 0) {
              setHits((prev) => {
                // Gộp các khung liền nhau (cách nhau < 1,5 giây) để danh sách gọn
                const last = prev[0];
                if (last && Math.abs(last.time - time) < 1.5) {
                  if (dets.length > last.detections.length) {
                    return [
                      {
                        ...last,
                        snapshot: dataUrl,
                        detections: dets,
                        threatCount: json.threatCount,
                        saved: last.saved || Boolean(json.loggedEventId),
                      },
                      ...prev.slice(1),
                    ];
                  }
                  return prev;
                }
                return [
                  {
                    time,
                    snapshot: dataUrl,
                    detections: dets,
                    threatCount: json.threatCount,
                    saved: Boolean(json.loggedEventId),
                  },
                  ...prev,
                ].slice(0, 200);
              });
            }
          } catch {
            setScanError(
              "Không gọi được máy chủ nhận diện (localhost:5000). Kiểm tra backend đã chạy chưa."
            );
            await new Promise((r) => setTimeout(r, 1200));
          }
        }
      }
      await new Promise((r) => setTimeout(r, 120));
    }
    scanningRef.current = false;
  }, []);

  const handlePlay = () => {
    setIsPlaying(true);
    if (!scanningRef.current) {
      scanningRef.current = true;
      scanLoop();
    }
  };

  const handlePause = () => {
    setIsPlaying(false);
    scanningRef.current = false;
  };

  const handleSeeked = () => {
    lastDetsRef.current = [];
    clearCanvas(overlayRef.current);
  };

  const jumpTo = (t: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = t;
    v.play().catch(() => {});
  };

  // Tổng hợp số lần gặp mỗi loài trong video
  const tally = hits.reduce<Record<string, { count: number; sample: LiveBoxDetection }>>(
    (acc, h) => {
      for (const d of h.detections) {
        const key = speciesLabel(d);
        acc[key] = acc[key] ? { ...acc[key], count: acc[key].count + 1 } : { count: 1, sample: d };
      }
      return acc;
    },
    {}
  );
  const threatMoments = hits.filter((h) => h.threatCount > 0).length;

  if (!videoUrl) {
    return (
      <div className="space-y-3">
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            loadFile(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            "flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed px-6 py-16 text-center cursor-pointer transition-colors",
            dragOver
              ? "border-[#E8A317] bg-[#FDF3DC]"
              : "border-[#1B1A17]/25 bg-[#F6F5F2] dark:bg-card hover:border-[#E8A317]"
          )}
        >
          <Upload className="h-7 w-7 text-[#8A5A00]" />
          <p className="text-[24px] leading-tight">Kéo video vào đây, hoặc bấm để chọn</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Video quay trước cửa tổ hoặc quanh vườn ong (.mp4, .mov, .webm, tối đa {MAX_VIDEO_MB} MB).
            Video chỉ phát trên máy bạn; mỗi khung hình được gửi tới máy chủ để nhận diện.
          </p>
          <input
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => {
              loadFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {fileError && <p className="text-sm text-[#B42318]">{fileError}</p>}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
      <canvas ref={captureRef} className="hidden" />

      <section className="xl:col-span-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 truncate text-sm">
            <span className="text-muted-foreground">Đang xem: </span>
            <span className="font-medium">{fileName}</span>
            {duration > 0 && <span className="text-muted-foreground"> · {formatClock(duration)}</span>}
          </p>
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 text-sm cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveThreats}
                onChange={(e) => setSaveThreats(e.target.checked)}
                className="h-4 w-4 accent-[#1B1A17]"
              />
              Lưu vào nhật ký khi thấy ong bắp cày
            </label>
            <button
              onClick={removeVideo}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
            >
              <X className="h-4 w-4" /> Đổi video
            </button>
          </div>
        </div>

        <div className="relative w-full overflow-hidden rounded-lg bg-[#111110]">
          <video
            ref={videoRef}
            src={videoUrl}
            controls
            playsInline
            muted
            onPlay={handlePlay}
            onPause={handlePause}
            onEnded={handlePause}
            onSeeked={handleSeeked}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            className="block aspect-video w-full object-contain"
          />
          <canvas ref={overlayRef} className="pointer-events-none absolute left-0 top-0" />

          {!isPlaying && framesScanned === 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/60 to-transparent px-4 py-3 text-sm text-white">
              Bấm phát để AI bắt đầu quét video.
            </div>
          )}
        </div>

        {current && (
          <p
            className="mt-3 text-sm font-medium"
            style={{ color: current.threatCount > 0 ? "#B42318" : "#18794E" }}
          >
            {current.threatCount > 0
              ? `Khung hình này có ${current.threatCount} ong bắp cày.`
              : current.count > 0
              ? `Khung hình này có ${current.beneficialCount} ong có lợi, không có ong bắp cày.`
              : "Khung hình này không có côn trùng nào vượt ngưỡng."}
            <span className="font-normal text-muted-foreground"> · {current.inferenceMs} ms/khung</span>
          </p>
        )}
        {scanError && <p className="mt-3 text-sm text-[#B42318]">{scanError}</p>}
      </section>

      <aside className="xl:col-span-4 space-y-8">
        <section>
          <h3 className="font-sans text-[13px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Tổng kết video
          </h3>
          <dl className="mt-3 grid grid-cols-3 border-y border-border text-center">
            <div className="py-3">
              <dd className="text-[28px] leading-none tabular-nums">{framesScanned}</dd>
              <dt className="mt-1 text-xs text-muted-foreground">khung đã quét</dt>
            </div>
            <div className="py-3 border-x border-border">
              <dd className="text-[28px] leading-none tabular-nums">{hits.length}</dd>
              <dt className="mt-1 text-xs text-muted-foreground">lần thấy ong</dt>
            </div>
            <div className="py-3">
              <dd className="text-[28px] leading-none tabular-nums text-[#B42318]">
                {threatMoments}
              </dd>
              <dt className="mt-1 text-xs text-muted-foreground">có ong bắp cày</dt>
            </div>
          </dl>

          {Object.keys(tally).length > 0 && (
            <ul className="mt-2 divide-y divide-border text-sm">
              {Object.entries(tally)
                .sort((a, b) => b[1].count - a[1].count)
                .map(([name, v]) => (
                  <li key={name} className="flex items-center justify-between py-2">
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: toneOf(v.sample) }} />
                      <em>{name}</em>
                    </span>
                    <span className="tabular-nums text-muted-foreground">{v.count} lần</span>
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section>
          <h3 className="font-sans text-[13px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Các thời điểm có ong
          </h3>
          {hits.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              {framesScanned > 0
                ? "Chưa thấy con nào trong phần đã xem."
                : "Phát video để bắt đầu. Mỗi lần AI thấy ong, thời điểm đó sẽ hiện ở đây."}
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-border max-h-[420px] overflow-y-auto pr-1">
              {hits.map((h, i) => (
                <li key={`${h.time}-${i}`}>
                  <button
                    onClick={() => jumpTo(h.time)}
                    className="flex w-full gap-3 py-3 text-left hover:bg-[#F6F5F2]/60 dark:hover:bg-card"
                    title="Tua video tới thời điểm này"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={h.snapshot} alt="" className="h-14 w-20 shrink-0 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {formatClock(h.time)}
                        {h.saved && <span className="text-[#18794E]"> · đã lưu nhật ký</span>}
                      </p>
                      {h.detections.slice(0, 2).map((d, k) => (
                        <p key={k} className="flex justify-between gap-2">
                          <em className="truncate" style={{ color: toneOf(d) }}>
                            {speciesLabel(d)}
                          </em>
                          <span className="tabular-nums text-muted-foreground">{d.confidence}%</span>
                        </p>
                      ))}
                      {h.detections.length > 2 && (
                        <p className="text-xs text-muted-foreground">và {h.detections.length - 2} con khác</p>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ẢNH                                                                 */
/* ------------------------------------------------------------------ */

function ImageUploadPanel({ confThreshold }: { confThreshold: number }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FrameResult | null>(null);

  const handleImage = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("image", file);
      form.append("conf", String(confThreshold));
      form.append("cameraId", "ai-lab-upload");
      form.append("cameraName", "Ảnh tải lên");
      form.append("location", "Ảnh do người dùng tải lên");
      const res = await fetch(`${API_BASE}/detect`, { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setResult(data);
    } catch (err: any) {
      setError(err?.message || "Không kết nối được máy chủ nhận diện (localhost:5000).");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <label className="flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-[#1B1A17]/25 bg-[#F6F5F2] dark:bg-card px-6 py-12 text-center cursor-pointer hover:border-[#E8A317] transition-colors">
        {uploading ? (
          <>
            <Loader2 className="h-7 w-7 animate-spin text-[#8A5A00]" />
            <p className="text-[15px]">Đang nhận diện…</p>
          </>
        ) : (
          <>
            <Upload className="h-7 w-7 text-[#8A5A00]" />
            <p className="text-[22px]">Chọn một ảnh ong để kiểm tra</p>
            <p className="text-sm text-muted-foreground">.jpg, .png hoặc .webp</p>
          </>
        )}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          disabled={uploading}
          onChange={(e) => {
            handleImage(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>

      {error && <p className="text-sm text-[#B42318]">{error}</p>}

      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7">
            <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-[#111110]">
              {result.annotatedUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resolveMediaUrl(result.annotatedUrl)}
                  alt="Ảnh đã khoanh vùng"
                  className="max-h-[460px] w-full object-contain"
                />
              ) : (
                <p className="text-sm text-white/70">Không có ảnh kết quả</p>
              )}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">Xử lý trong {result.inferenceMs} ms</p>
          </div>

          <div className="lg:col-span-5">
            <p
              className="text-[24px] leading-snug"
              style={{ color: result.threatCount > 0 ? "#B42318" : "#18794E" }}
            >
              {result.threatCount > 0
                ? `Có ${result.threatCount} ong bắp cày trong ảnh`
                : result.count > 0
                ? "Không có ong bắp cày"
                : "Không nhận ra côn trùng nào"}
            </p>
            {result.detections.length > 0 && (
              <ul className="mt-4 divide-y divide-border border-y border-border">
                {result.detections.map((d, i) => (
                  <li key={i} className="py-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[18px] italic" style={{ color: toneOf(d) }}>
                        {speciesLabel(d)}
                      </p>
                      <span className="tabular-nums text-sm font-medium">{d.confidence}%</span>
                    </div>
                    <p className="text-sm text-muted-foreground">{d.commonName}</p>
                    <p className="mt-1.5 text-sm text-foreground/80">{d.solution}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
