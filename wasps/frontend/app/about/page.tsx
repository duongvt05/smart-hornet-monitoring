"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Cpu,
  Camera,
  Database,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  ExternalLink,
  Layers,
  Radio,
  Search,
} from "lucide-react";
import PublicNavbar from "@/components/layout/public-navbar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  FALLBACK_SPECIES,
  SpeciesInfo,
  SystemOverview,
  fetchSpeciesCatalog,
  fetchSystemOverview,
} from "@/lib/data/species";

export default function AmiInspiredAboutPage() {
  const [overview, setOverview] = useState<SystemOverview | null>(null);
  const [species, setSpecies] = useState<SpeciesInfo[]>(FALLBACK_SPECIES);
  const [filter, setFilter] = useState<"all" | "threat" | "beneficial">("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchSystemOverview().then(setOverview);
    fetchSpeciesCatalog().then(setSpecies);
  }, []);

  const filteredSpecies = species.filter((sp) => {
    if (filter === "beneficial" && !sp.isBeneficial) return false;
    if (filter === "threat" && sp.isBeneficial) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        sp.commonName.toLowerCase().includes(q) ||
        sp.scientificName.toLowerCase().includes(q) ||
        sp.identification.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicNavbar />

      {/* HERO BANNER (AMI - AUTOMATED MONITORING OF INSECTS STYLE) */}
      <section className="bg-[#0D1F17] text-white py-14 border-b border-white/10">
        <div className="container mx-auto px-4 lg:px-8 max-w-6xl space-y-4">
          <span className="font-mono text-xs uppercase tracking-widest text-[#F3A516]">
            OPEN SCIENCE &amp; NON-LETHAL INSECT VISION • HORNETAI ARCHITECTURE
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight max-w-3xl">
            Công nghệ Giám sát Côn trùng Tự động &amp; Nhận diện Đa Loài Bằng AI
          </h1>
          <p className="text-slate-300 max-w-3xl text-base leading-relaxed">
            Lấy cảm hứng từ chuẩn trạm bẫy ảnh sinh thái không sát hại (Non-lethal Automated Insect Monitoring), HornetAI kết hợp phần cứng biên Raspberry Pi 4, luồng camera độ phân giải cao và mô hình thị giác máy tính <strong>Dual-Expert YOLOv8</strong> được huấn luyện trên hơn 4.835 ảnh đa nguồn.
          </p>
        </div>
      </section>

      <main className="container mx-auto px-4 lg:px-8 py-12 max-w-6xl space-y-14">
        {/* 1. HARDWARE & AI PIPELINE ARCHITECTURE */}
        <section className="space-y-6">
          <div>
            <span className="font-mono text-xs uppercase tracking-widest text-primary font-semibold">
              01 • HARDWARE TO CLOUD WORKFLOW
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
              Kiến trúc Trạm Camera Tổ Ong &amp; Mạng Nơ-ron Hai Tầng
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl border border-border bg-card p-6 space-y-3 shadow-sm">
              <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Camera className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold">1. Trạm Quang Học &amp; Biên IoT</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Camera CSI/RTSP đặt tại khe cửa tổ (lưới chuẩn 5.5 mm) và vành đai vườn kết nối <strong>Raspberry Pi 4</strong>, tự động chụp &amp; phát luồng video H.264 30 FPS kèm cảm biến nhiệt độ, độ ẩm.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6 space-y-3 shadow-sm">
              <div className="h-11 w-11 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center">
                <Database className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold">2. Tập Dữ Liệu Đa Nguồn 4.835 Ảnh</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Hợp nhất <strong>3.385 ảnh hộp bao `hornet3000`</strong> với <strong>1.450 ảnh thực địa chuẩn nghiên cứu (iNaturalist Research-Grade)</strong> cho đủ 7 loài ong và ảnh nền đối chứng (Hard Negatives), khử trùng SHA-1.
              </p>
              <a
                href="https://colab.research.google.com/drive/1d1iADPkSW__ehiOoRlafPUoHPaxJKgCb"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline pt-1"
              >
                Mở Notebook huấn luyện v2.5 trên Google Colab
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6 space-y-3 shadow-sm">
              <div className="h-11 w-11 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
                <Cpu className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold">3. Suy Luận Dual-Expert YOLOv8</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Kết hợp mô hình 7 loài mới (`best.pt`) với chuyên gia 100-epoch (`best_3class_legacy.pt`) và cơ chế `agnostic_nms=True`, đạt tốc độ ~49 ms/khung, ngăn chặn hoàn toàn báo động giả khi ong mật về tổ.
              </p>
              <Link
                href="/dashboard/ai-model"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline pt-1"
              >
                Quản lý &amp; Nạp nóng trọng số best.pt →
              </Link>
            </div>
          </div>
        </section>

        {/* 2. SPECIES TAXONOMY & IDENTIFICATION GUIDE */}
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border pb-5">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-primary font-semibold">
                02 • ENTOMOLOGICAL IDENTIFICATION ATLAS
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                Danh mục 7 Loài Ong Hệ Thống Phân Loại Tự Động
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setFilter("all")}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  filter === "all" ? "bg-primary text-primary-foreground" : "bg-card border border-border"
                }`}
              >
                Tất cả ({species.length})
              </button>
              <button
                onClick={() => setFilter("threat")}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  filter === "threat" ? "bg-[#E34635] text-white" : "bg-card border border-border"
                }`}
              >
                Ong Bắp Cày &amp; Xâm Lấn ({species.filter((s) => !s.isBeneficial).length})
              </button>
              <button
                onClick={() => setFilter("beneficial")}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  filter === "beneficial" ? "bg-[#1E8E5A] text-white" : "bg-card border border-border"
                }`}
              >
                Ong Thụ Phấn Có Lợi ({species.filter((s) => s.isBeneficial).length})
              </button>
            </div>
          </div>

          <div className="relative max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm loài ong theo tên Việt, tên khoa học, đặc điểm..."
              className="pl-9 bg-card"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredSpecies.map((sp) => (
              <div
                key={sp.key}
                className="rounded-2xl border border-border bg-card p-6 space-y-4 shadow-sm flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="font-mono text-xs">
                        Class #{sp.classId}
                      </Badge>
                      {sp.isBeneficial ? (
                        <Badge className="bg-[#1E8E5A] text-white">Loài có lợi • Bảo vệ</Badge>
                      ) : sp.severity === "critical" ? (
                        <Badge className="bg-[#E34635] text-white">Nguy hiểm rất cao</Badge>
                      ) : (
                        <Badge className="bg-[#F3A516] text-slate-950">Cảnh báo ({sp.risk})</Badge>
                      )}
                    </div>
                    <span className="font-mono text-xs text-muted-foreground">{sp.sizeMm}</span>
                  </div>

                  <div>
                    <h3 className="font-display text-xl font-bold">{sp.commonName}</h3>
                    <p className="text-sm italic text-muted-foreground">
                      {sp.scientificName} • {sp.origin}
                    </p>
                  </div>

                  <div className="rounded-xl bg-muted/50 p-3.5 space-y-1 text-xs">
                    <p className="font-semibold text-foreground">Nhận dạng hình thái:</p>
                    <p className="text-muted-foreground leading-relaxed">{sp.identification}</p>
                  </div>

                  <div className="rounded-xl bg-muted/50 p-3.5 space-y-1 text-xs">
                    <p className="font-semibold text-foreground">Tập tính sinh thái:</p>
                    <p className="text-muted-foreground leading-relaxed">{sp.behavior}</p>
                  </div>
                </div>

                <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 text-xs">
                  <strong className="text-foreground">Giải pháp phòng vệ tự động: </strong>
                  <span className="text-muted-foreground">{sp.solution}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
