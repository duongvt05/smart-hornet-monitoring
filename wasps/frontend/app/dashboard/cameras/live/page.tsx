"use client";

import React from "react";
import ApiaryRealtimeObservatory from "@/components/streaming/apiary-realtime-observatory";

export default function DashboardLiveApiaryPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <p className="font-mono text-xs uppercase tracking-widest text-honey">
          GIÁM SÁT ĐỒNG RUỘNG TRỰC TUYẾN
        </p>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold mt-1">
          Vườn Ong Real-Time &amp; Bộ Quét Thị Giác YOLO
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Toàn bộ các góc quay tại cửa tổ, cầu sáp mật và vành đai bìa rừng cùng nhật ký tọa độ AI quét trực tiếp.
        </p>
      </div>

      <ApiaryRealtimeObservatory />
    </div>
  );
}
