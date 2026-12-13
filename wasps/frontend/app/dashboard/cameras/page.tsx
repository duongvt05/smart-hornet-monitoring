"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCameras } from "@/lib/data/cameras";
import { Camera } from "@/lib/types";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Search,
  Filter,
  Grid2X2,
  Columns,
  Loader2,
  Video,
  Settings,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";

export default function CamerasPage() {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [view, setView] = useState<"grid" | "groups">("grid");
  const [showOffline, setShowOffline] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const data = await getCameras();
        setCameras(data);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const filteredCameras = cameras.filter((camera) => {
    if (!showOffline && camera.status === "offline") return false;
    if (
      searchQuery &&
      !camera.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !camera.location.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const locationCounts = filteredCameras.reduce((acc, camera) => {
    acc[camera.location] = (acc[camera.location] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="container mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Danh sách Trạm Camera Giám sát
          </h1>
          <p className="text-muted-foreground text-sm">
            Quản lý toàn bộ các nút Camera tại cửa tổ ong, vườn thụ phấn và thiết bị Raspberry Pi 4.
          </p>
        </div>

        <div className="flex gap-2">
          <Link href="/dashboard/cameras/live">
            <Button size="sm" className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold gap-1.5">
              <Video className="h-4 w-4" />
              Xem Tất cả Live AI
            </Button>
          </Link>
          <Link href="/dashboard/settings">
            <Button size="sm" variant="outline" className="gap-1.5">
              <Settings className="h-4 w-4" />
              Thêm / Sửa Camera
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="relative w-full md:w-auto flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Tìm theo tên hoặc khu vực..."
            className="pl-8 w-full"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Filter className="h-4 w-4 mr-2" />
                Bộ lọc
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Trạng thái Camera</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem
                checked={showOffline}
                onCheckedChange={(checked) => setShowOffline(Boolean(checked))}
              >
                Hiển thị cả camera ngoại tuyến
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="flex items-center border rounded-md">
            <Button
              variant={view === "grid" ? "default" : "ghost"}
              size="sm"
              className="h-9 rounded-r-none"
              onClick={() => setView("grid")}
            >
              <Grid2X2 className="h-4 w-4" />
            </Button>
            <Button
              variant={view === "groups" ? "default" : "ghost"}
              size="sm"
              className="h-9 rounded-l-none border-l"
              onClick={() => setView("groups")}
            >
              <Columns className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center p-12">
          <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
        </div>
      ) : view === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCameras.map((camera) => (
            <Card key={camera.id} className="overflow-hidden border-border/80">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{camera.name}</CardTitle>
                  <Badge
                    className={
                      camera.status === "online"
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-700 text-slate-200"
                    }
                  >
                    {camera.status}
                  </Badge>
                </div>
                <CardDescription>
                  {camera.location} • {camera.model}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="aspect-video bg-slate-950 rounded-lg overflow-hidden flex items-center justify-center relative">
                  {camera.status === "online" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={camera.thumbnailUrl}
                      alt={camera.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-xs text-slate-500">Camera ngoại tuyến</span>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground font-mono">{camera.id}</span>
                  <Link href={`/dashboard/cameras/live?cam=${encodeURIComponent(camera.id)}`}>
                    <Button size="sm" variant="outline" className="gap-1.5">
                      <Video className="h-3.5 w-3.5 text-amber-500" />
                      Mở Live AI
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {Object.keys(locationCounts).map((location) => (
            <Card key={location}>
              <CardHeader>
                <CardTitle className="text-lg">{location}</CardTitle>
                <CardDescription>{locationCounts[location]} trạm camera</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredCameras
                  .filter((c) => c.location === location)
                  .map((camera) => (
                    <div
                      key={camera.id}
                      className="border rounded-xl p-3.5 flex items-center justify-between gap-2"
                    >
                      <div>
                        <h3 className="font-semibold text-sm">{camera.name}</h3>
                        <Badge
                          variant={camera.status === "online" ? "default" : "secondary"}
                          className="mt-1"
                        >
                          {camera.status}
                        </Badge>
                      </div>
                      <Link href={`/dashboard/cameras/live?cam=${encodeURIComponent(camera.id)}`}>
                        <Button size="sm" variant="outline">
                          Live AI
                        </Button>
                      </Link>
                    </div>
                  ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
