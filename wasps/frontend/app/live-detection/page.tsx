"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SiteHeader from "@/components/site/site-header";
import SiteFooter from "@/components/site/site-footer";
import { PageTitle } from "@/components/site/ui";
import CameraWall from "@/components/site/camera-wall";
import UploadDetector from "@/components/streaming/upload-detector";

function CameraContent() {
  const params = useSearchParams();

  if (params.get("tab") === "upload") {
    return (
      <>
        <PageTitle
          title="Thử nhận diện với ảnh của bạn"
          lead="Tải lên một ảnh hoặc video có ong. Mô hình chạy trên máy chủ và khoanh vùng từng con ngay trên hình."
          aside={
            <Link href="/live-detection" className="btn-secondary">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Về phòng giám sát
            </Link>
          }
        />
        <div className="container-site py-10">
          <UploadDetector />
        </div>
        <SiteFooter />
      </>
    );
  }

  return <CameraWall focusId={params.get("station")} />;
}

export default function LiveDetectionPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <Suspense fallback={<div className="min-h-screen bg-[#0E0E0D]" />}>
        <CameraContent />
      </Suspense>
    </div>
  );
}
