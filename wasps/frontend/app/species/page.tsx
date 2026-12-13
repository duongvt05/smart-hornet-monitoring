"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PublicNavbar from "@/components/layout/public-navbar";
import { FALLBACK_SPECIES, SpeciesInfo, fetchSpeciesCatalog } from "@/lib/data/species";

export default function BotanicalSpeciesGuidePage() {
  const [species, setSpecies] = useState<SpeciesInfo[]>(FALLBACK_SPECIES);
  const [filter, setFilter] = useState<"all" | "critical" | "warning" | "beneficial">("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetchSpeciesCatalog().then(setSpecies);
  }, []);

  const filtered = useMemo(() => {
    return species.filter((sp) => {
      if (filter === "beneficial" && !sp.isBeneficial) return false;
      if (filter === "critical" && (sp.isBeneficial || sp.severity !== "critical")) return false;
      if (filter === "warning" && (sp.isBeneficial || sp.severity === "critical")) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          sp.commonName.toLowerCase().includes(q) ||
          sp.scientificName.toLowerCase().includes(q) ||
          sp.identification.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [species, filter, query]);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicNavbar />

      <main className="container mx-auto px-4 md:px-8 py-10 md:py-14 space-y-10">
        {/* Field Journal Header */}
        <div className="border-b border-border pb-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-8 space-y-2.5">
            <p className="font-mono text-xs uppercase tracking-widest text-honey">
              CẨM NANG ĐỊNH DANH CÔN TRÙNG HỌC • ĐỒNG BỘ MÔ HÌNH THỊ GIÁC AI
            </p>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight">
              Sổ Tay Thực Địa Các Loài Ong Tại Trại
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed">
              Tài liệu đối chiếu đặc điểm hình thái, kích thước cơ thể, tập tính săn mồi/thụ phấn và quy tắc phản ứng tự động của trạm quan trắc đối với từng loài.
            </p>
          </div>
          <div className="lg:col-span-4 flex lg:justify-end">
            <Link
              href="/live-detection"
              className="inline-flex items-center justify-center rounded-xl bg-[#18432E] text-white px-5 py-3 text-xs font-bold uppercase tracking-wider hover:opacity-95 transition-opacity"
            >
              Xem Live Detection (7 Camera AI) →
            </Link>
          </div>
        </div>

        {/* Filter Tabs & Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-4">
          <div className="flex flex-wrap gap-2 font-mono text-xs">
            {[
              { id: "all", label: `TẤT CẢ (${species.length})` },
              {
                id: "critical",
                label: `ONG SĂN MỒI NGUY HIỂM (${species.filter((s) => !s.isBeneficial && s.severity === "critical").length})`,
              },
              {
                id: "warning",
                label: `NHÓM CẢNH BÁO (${species.filter((s) => !s.isBeneficial && s.severity !== "critical").length})`,
              },
              {
                id: "beneficial",
                label: `ONG MẬT & THỤ PHẤN CÓ LỢI (${species.filter((s) => s.isBeneficial).length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id as any)}
                className={`px-3.5 py-2 border transition-colors ${
                  filter === tab.id
                    ? "bg-forest text-[#F5F0E6] border-forest"
                    : "bg-card text-foreground border-border hover:border-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tra cứu tên Việt, tên Latin, màu đốt bụng..."
            className="w-full md:w-80 border border-border bg-card px-3.5 py-2 text-sm focus:outline-none focus:border-forest"
          />
        </div>

        {/* Specimen Plates */}
        <div className="divide-y divide-border border-y border-border bg-card">
          {filtered.map((sp) => (
            <article key={sp.key} className="p-6 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 space-y-2 border-b lg:border-b-0 lg:border-r border-border pb-4 lg:pb-0 lg:pr-6">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="text-muted-foreground">NHÃN AI #{sp.classId}</span>
                  <span
                    className={`px-2 py-0.5 font-semibold ${
                      sp.isBeneficial
                        ? "bg-emerald-900/15 text-emerald-800 dark:text-emerald-300"
                        : sp.severity === "critical"
                        ? "bg-terracotta/15 text-terracotta"
                        : "bg-honey/15 text-honey"
                    }`}
                  >
                    {sp.isBeneficial
                      ? "LOÀI CÓ LỢI • BẢO VỆ"
                      : sp.severity === "critical"
                      ? "XÂM LẤN • NGUY HIỂM CAO"
                      : "CẢNH BÁO TRUNG BÌNH"}
                  </span>
                </div>

                <h2 className="font-serif text-2xl font-bold pt-1">{sp.commonName}</h2>
                <p className="font-serif italic text-base text-muted-foreground">
                  {sp.scientificName} ({sp.englishName})
                </p>

                <div className="pt-3 space-y-1 font-mono text-xs text-muted-foreground">
                  <p>Chiều dài cơ thể: <strong className="text-foreground">{sp.sizeMm}</strong></p>
                  <p>Vùng phân bố: <strong className="text-foreground">{sp.origin}</strong></p>
                  <p>
                    Trạng thái mô hình:{" "}
                    <strong className={sp.activeInLoadedModel ? "text-emerald-700 dark:text-emerald-400" : "text-honey"}>
                      {sp.activeInLoadedModel ? "Đang hoạt động trực tiếp trong best.pt" : "Đã tích hợp trong bộ dữ liệu mở rộng"}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                <div className="space-y-3">
                  <div>
                    <h3 className="font-mono text-[11px] uppercase tracking-wider text-honey font-semibold">
                      Đặc điểm nhận dạng ngoài đồng
                    </h3>
                    <p className="text-muted-foreground leading-relaxed mt-1">{sp.identification}</p>
                  </div>
                  <div>
                    <h3 className="font-mono text-[11px] uppercase tracking-wider text-honey font-semibold">
                      Tập tính sinh học &amp; Mùa vụ
                    </h3>
                    <p className="text-muted-foreground leading-relaxed mt-1">{sp.behavior}</p>
                  </div>
                </div>

                <div className="flex flex-col justify-between border border-border bg-background/60 p-4 space-y-3">
                  <div>
                    <h3 className="font-mono text-[11px] uppercase tracking-wider text-foreground font-semibold">
                      Biện pháp Can thiệp &amp; Phản ứng Trạm AI
                    </h3>
                    <p className="text-muted-foreground leading-relaxed mt-1.5">{sp.solution}</p>
                  </div>
                  <div className="border-t border-border pt-2.5 font-mono text-xs text-foreground">
                    Lệnh tự động: {sp.actionTaken}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
