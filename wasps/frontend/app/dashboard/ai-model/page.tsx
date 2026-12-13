"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Cpu,
  Upload,
  ExternalLink,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Layers,
  Terminal,
  Bug,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { API_V1 } from "@/lib/api-config";
import {
  SpeciesInfo,
  fetchSpeciesCatalog,
  uploadTrainedModel,
} from "@/lib/data/species";

interface ModelInfoResponse {
  weightsPath: string;
  weightsSizeMb: number;
  loadedAt: string;
  classes: Record<string, string>;
  classCount: number;
  metrics: {
    mAP50?: number;
    mAP50_95?: number;
    precision?: number;
    recall?: number;
    epochs_trained?: number;
  };
  colabNotebookUrl: string;
}

export default function AiModelManagementPage() {
  const { toast } = useToast();
  const [modelInfo, setModelInfo] = useState<ModelInfoResponse | null>(null);
  const [species, setSpecies] = useState<SpeciesInfo[]>([]);
  const [loading, setLoading] = useState(true);

  const [weightsFile, setWeightsFile] = useState<File | null>(null);
  const [catalogFile, setCatalogFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, spList] = await Promise.all([
        fetch(`${API_V1}/model/info`, { cache: "no-store" }).then((r) =>
          r.ok ? r.json() : null
        ),
        fetchSpeciesCatalog(),
      ]);
      if (mRes) setModelInfo(mRes);
      setSpecies(spList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleHotReloadUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weightsFile) {
      toast({
        title: "Thiếu tệp trọng số",
        description: "Vui lòng chọn file best.pt vừa huấn luyện từ Colab hoặc máy local.",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);
    try {
      const res = await uploadTrainedModel(weightsFile, catalogFile);
      toast({
        title: "Nạp nóng Model AI thành công!",
        description: `${res.message} (${res.classCount} lớp nhận diện đang hoạt động).`,
      });
      setWeightsFile(null);
      setCatalogFile(null);
      await loadAll();
    } catch (err: any) {
      toast({
        title: "Không thể nạp Model",
        description: err?.message || "Vui lòng đăng nhập bằng tài khoản Admin.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const pct = (v?: number) => (typeof v === "number" ? `${(v * 100).toFixed(1)}%` : "—");

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Quản trị Model AI &amp; Pipeline Đa Dữ Liệu
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Theo dõi trọng số YOLO đang chạy trên máy chủ, huấn luyện mở rộng trên Google Colab và nạp nóng `best.pt` mới không cần khởi động lại hệ thống.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={loadAll} className="gap-1.5">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Làm mới
          </Button>
          <a
            href={
              modelInfo?.colabNotebookUrl ||
              "https://colab.research.google.com/drive/1d1iADPkSW__ehiOoRlafPUoHPaxJKgCb"
            }
            target="_blank"
            rel="noreferrer"
          >
            <Button size="sm" className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold gap-1.5">
              Mở Colab hornet_train.ipynb
              <ExternalLink className="h-4 w-4" />
            </Button>
          </a>
        </div>
      </div>

      {/* METRICS CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase">Trọng số Đang Chạy</p>
            <p className="text-xl font-bold text-amber-500 mt-1">
              best.pt ({modelInfo?.weightsSizeMb ?? 6.2} MB)
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {modelInfo?.classCount ?? 3} lớp trong checkpoint hiện tại
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase">Độ chính xác mAP@50</p>
            <p className="text-2xl font-bold text-emerald-500 mt-1">
              {pct(modelInfo?.metrics?.mAP50)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              mAP@50-95: {pct(modelInfo?.metrics?.mAP50_95)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase">Precision (Độ chuẩn xác)</p>
            <p className="text-2xl font-bold mt-1">{pct(modelInfo?.metrics?.precision)}</p>
            <p className="text-xs text-muted-foreground mt-1">Hạn chế tối đa cảnh báo giả</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase">Recall (Độ phủ phát hiện)</p>
            <p className="text-2xl font-bold mt-1">{pct(modelInfo?.metrics?.recall)}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Epochs: {modelInfo?.metrics?.epochs_trained ?? 100}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* HOT-RELOAD UPLOAD CARD */}
        <Card className="border-amber-500/30">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Upload className="h-5 w-5 text-amber-500" />
              Nạp Nóng Trọng Số AI Mới (`best.pt`)
            </CardTitle>
            <CardDescription>
              Sau khi chạy xong `hornet_train.ipynb` trên Google Colab (xuất ra thư mục `hornetAI_v2_exports/`), tải tệp `best.pt` lên đây để nâng cấp toàn bộ Camera &amp; API ngay lập tức.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleHotReloadUpload} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">
                  1. Tệp trọng số YOLO (`best.pt`) <span className="text-red-500">*</span>
                </label>
                <input
                  type="file"
                  accept=".pt"
                  onChange={(e) => setWeightsFile(e.target.files?.[0] || null)}
                  className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-amber-500/15 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-amber-500 hover:file:bg-amber-500/25 border border-border rounded-lg p-1.5"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">
                  2. Danh mục loài mở rộng (`species_catalog.json` — Tùy chọn)
                </label>
                <input
                  type="file"
                  accept=".json"
                  onChange={(e) => setCatalogFile(e.target.files?.[0] || null)}
                  className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3.5 file:py-2 file:text-xs file:font-semibold hover:file:bg-muted/80 border border-border rounded-lg p-1.5"
                />
              </div>

              <Button
                type="submit"
                disabled={uploading || !weightsFile}
                className="w-full bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold gap-2"
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Đang kiểm định &amp; nạp nóng YOLO...
                  </>
                ) : (
                  <>
                    <Cpu className="h-4 w-4" />
                    Cập nhật Trọng số AI Ngay
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* LOCAL & COLAB TRAINING CLI GUIDE */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Terminal className="h-5 w-5 text-amber-500" />
              Quy trình Gộp Đa Dataset &amp; Huấn luyện Mở Rộng
            </CardTitle>
            <CardDescription>
              Hỗ trợ cả Google Colab T4 GPU và chạy trực tiếp bằng script trong `train_hornet/`
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="rounded-xl bg-muted p-3.5 space-y-1.5 font-mono">
              <p className="text-amber-500 font-sans font-semibold">
                Bước 1: Gộp nhiều dataset (YOLO / COCO / Folder) &amp; khử trùng SHA-1
              </p>
              <p className="break-all">
                python train_hornet/dataset_pipeline.py --inputs dataset_A dataset_B dataset_bees --output merged_hornet_dataset
              </p>
            </div>

            <div className="rounded-xl bg-muted p-3.5 space-y-1.5 font-mono">
              <p className="text-amber-500 font-sans font-semibold">
                Bước 2: Train YOLOv8s đa loài + Xuất ONNX cho Pi 4 + Tự động nạp vào Backend
              </p>
              <p className="break-all">
                python train_hornet/train_pipeline.py --data merged_hornet_dataset/hornet_multi.yaml --base-model yolov8s.pt --export-onnx --deploy-backend
              </p>
            </div>

            <div className="rounded-xl border border-border p-3 text-muted-foreground font-sans">
              <strong className="text-foreground">Trên Google Colab:</strong> Bạn chỉ cần bỏ thêm bất kỳ file `.zip` dataset ong nào vào thư mục Google Drive{" "}
              <code>MyDrive/hornetAI_custom_datasets/</code> rồi nhấn <strong>Run All</strong> trong{" "}
              <code>hornet_train.ipynb</code>.
            </div>
          </CardContent>
        </Card>
      </div>

      {/* SPECIES CLASS REGISTRY */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Layers className="h-5 w-5 text-amber-500" />
            Trạng thái Ánh xạ Lớp Nhận diện (`species_catalog.json` ↔ `best.pt`)
          </CardTitle>
          <CardDescription>
            Danh sách các lớp trong hệ thống và trạng thái kích hoạt trong tệp trọng số đang chạy
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {species.map((sp) => (
            <div
              key={sp.key}
              className="rounded-xl border border-border p-3.5 flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm">{sp.commonName}</p>
                  <p className="text-xs italic text-muted-foreground">{sp.scientificName}</p>
                </div>
                <Badge variant="outline" className="font-mono text-xs shrink-0">
                  ID {sp.classId}
                </Badge>
              </div>
              <div className="flex items-center justify-between pt-1">
                <Badge
                  className={
                    sp.isBeneficial
                      ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"
                      : "bg-red-500/15 text-red-400 border-red-500/30"
                  }
                >
                  {sp.isBeneficial ? "Ong có lợi (An toàn)" : `Rủi ro: ${sp.risk}`}
                </Badge>
                {sp.activeInLoadedModel ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-500">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Active trong best.pt
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-amber-500">
                    <Bug className="h-3.5 w-3.5" />
                    Kích hoạt sau khi train v2
                  </span>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
