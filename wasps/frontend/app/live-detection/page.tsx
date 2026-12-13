"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Radio, ShieldAlert, ShieldCheck, AlertTriangle } from "lucide-react";
import PublicNavbar from "@/components/layout/public-navbar";
import ApiaryRealtimeObservatory from "@/components/streaming/apiary-realtime-observatory";

function LiveDetectionContent() {
  const searchParams = useSearchParams();
  const stationParam = searchParams.get("station") || "garden-02";

  return <ApiaryRealtimeObservatory initialStationId={stationParam} />;
}

export default function LiveDetectionPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicNavbar />

      {/* MajeteWatch-style Dark Subheader Banner */}
      <section className="border-b border-white/10 bg-[#0B1B13] text-white">
        <div className="container mx-auto px-4 lg:px-8 py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[#F3A516]">
              <Radio className="h-3.5 w-3.5 text-[#E34635] animate-pulse" />
              LIVE AI CAMERA TRAP &amp; REAL-TIME YOLOv8 INFERENCE
            </div>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight">
              Giám Sát Trực Tiếp Vườn Ong &amp; Luồng Phân Tích YOLOv8
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Camera trung tâm hiển thị luồng H.264 thời gian thực cùng lưới khóa tọa độ; bảng bên phải ghi nhận tức thì loài côn trùng, độ tin cậy, tọa độ bounding box và lưu bằng chứng hình ảnh vào cơ sở dữ liệu.
            </p>
          </div>

          {/* Color Legend */}
          <div className="flex flex-wrap lg:flex-col gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-mono shrink-0">
            <div className="flex items-center gap-2 text-[#FF7A6B]">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>Đỏ: Ong bắp cày nguy hiểm cao (Critical)</span>
            </div>
            <div className="flex items-center gap-2 text-[#F3A516]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>Vàng: Ong cảnh báo trung bình (Warning)</span>
            </div>
            <div className="flex items-center gap-2 text-[#2DB370]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Xanh: Ong mật &amp; thụ phấn có lợi (Safe)</span>
            </div>
          </div>
        </div>
      </section>

      <main className="container mx-auto px-4 lg:px-8 py-6 lg:py-8 flex-1">
        <Suspense fallback={<div className="py-12 text-center font-mono text-sm">Đang kết nối luồng camera AI...</div>}>
          <LiveDetectionContent />
        </Suspense>
      </main>
    </div>
  );
}
