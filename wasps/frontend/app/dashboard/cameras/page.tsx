"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { useNotifications } from "@/lib/hooks/use-notifications";
import { SOURCE_TYPE_LABEL, Station, fetchStations, splitStationName, timeAgo } from "@/lib/hornet";
import { Btn, EmptyState, Notice, PageHeader, Panel, StatusDot, Switch } from "@/components/admin/admin-ui";
import { useAuth } from "@/components/providers/auth-provider";
import { API_V1, getAuthHeaders } from "@/lib/api-config";
import StationForm from "@/components/admin/station-form";
import { cn } from "@/lib/utils";

type Filter = "all" | "alert" | "off";

export default function CamerasPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { notifications } = useNotifications();
  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [formOpen, setFormOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      setStations(await fetchStations());
      setError(null);
    } catch {
      setError("Không tải được danh sách trạm. Kiểm tra backend đang chạy.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (notifications.length) load();
  }, [notifications.length, load]);

  const online = stations.filter((s) => s.online).length;
  const withAlerts = stations.filter((s) => s.threats24h > 0).length;
  const shown = stations.filter((s) => (filter === "alert" ? s.threats24h > 0 : filter === "off" ? !s.online : true));

  return (
    <div>
      <PageHeader
        title="Camera vườn"
        description="Các trạm camera đặt quanh trại ong. Bấm vào một trạm để xem trực tiếp và lịch sử của trạm."
        actions={
          <Btn variant="primary" onClick={() => setFormOpen(true)}>
            Thêm trạm
          </Btn>
        }
      />

      {error && (
        <div className="mb-6">
          <Notice tone="danger">{error}</Notice>
        </div>
      )}

      <MonitorPanel stationCount={stations.filter((s) => s.online && s.streamable).length} />

      <div className="mb-5 mt-8 flex flex-wrap gap-2">
        {(
          [
            { id: "all", label: `Tất cả (${stations.length})` },
            { id: "alert", label: `Có ong bắp cày trong 24 giờ (${withAlerts})` },
            { id: "off", label: `Đang tắt (${stations.length - online})` },
          ] as { id: Filter; label: string }[]
        ).map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
              filter === f.id ? "border-foreground bg-foreground text-background" : "border-border bg-background hover:bg-secondary"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Đang tải…</p>
      ) : shown.length === 0 ? (
        <Panel>
          <EmptyState title={stations.length ? "Không có trạm nào khớp" : "Chưa có trạm nào"}>
            {stations.length ? "Chọn bộ lọc khác." : "Bấm Thêm trạm để khai báo camera đầu tiên."}
          </EmptyState>
        </Panel>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((s) => {
            const n = splitStationName(s.name);
            return (
              <Link
                key={s.id}
                href={`/dashboard/cameras/${s.id}`}
                className="group overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-[0_8px_24px_-12px_rgba(0,0,0,0.18)]"
              >
                <div className="relative aspect-video bg-[#111110]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={s.thumbnailUrl}
                    onError={(e) => (e.currentTarget.style.visibility = "hidden")}
                    alt=""
                    className={cn("h-full w-full object-cover", !s.online && "opacity-40 grayscale")}
                    loading="lazy"
                  />
                  {s.threats24h > 0 && (
                    <span className="absolute left-3 top-3 rounded-full bg-[#B42318] px-2.5 py-0.5 text-xs font-medium text-white">
                      {s.threats24h} lần có ong bắp cày
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{n.code || s.id}</p>
                      <p className="truncate font-medium group-hover:underline">{n.title}</p>
                    </div>
                    <StatusDot tone={s.online ? "ok" : "off"} label={s.online ? "Hoạt động" : s.sourceType === "missing" ? "Mất nguồn" : "Tắt"} />
                  </div>
                  <p className="mt-1 truncate text-sm text-muted-foreground">{s.location}</p>
                  <div className="mt-3 flex justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                    <span>{SOURCE_TYPE_LABEL[s.sourceType]}</span>
                    <span>Lần cuối: {timeAgo(s.lastEventAt)}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <Panel className="mt-10" title="Một trạm hoạt động thế nào">
        <div className="grid gap-6 text-sm leading-relaxed text-muted-foreground md:grid-cols-3">
          <div>
            <p className="font-medium text-foreground">Camera IP, camera cắm máy chủ, video mẫu</p>
            <p className="mt-1">
              Máy chủ đọc hình, nhận diện từng khung và phát lại hình đã vẽ khung. Việc này chạy khi có người mở trạm, hoặc liên
              tục nếu bật giám sát liên tục. Thấy ong bắp cày thì lưu ảnh và gửi cảnh báo.
            </p>
          </div>
          <div>
            <p className="font-medium text-foreground">Raspberry Pi gửi ảnh</p>
            <p className="mt-1">
              Pi tự chụp ở cửa tổ và gửi ảnh lên máy chủ kèm nhiệt độ, độ ẩm. Máy chủ nhận diện, lưu nhật ký và gửi cảnh báo ngay, không
              cần ai mở trang.
            </p>
          </div>
          <div>
            <p className="font-medium text-foreground">Cảnh báo đi đâu</p>
            <p className="mt-1">
              Về trang quản trị và Telegram, theo điều kiện cài trong mục{" "}
              <Link href="/dashboard/notifications" className="link-underline text-foreground">
                Thông báo
              </Link>
              .
            </p>
          </div>
        </div>
      </Panel>

      <StationForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={(id) => {
          setFormOpen(false);
          toast({ title: "Đã thêm trạm" });
          router.push(`/dashboard/cameras/${id}`);
        }}
        onError={(m) => toast({ title: "Không lưu được", description: m, variant: "destructive" })}
      />
    </div>
  );
}

const INTERVALS = [
  { v: 1, l: "mỗi giây" },
  { v: 2, l: "2 giây một lần" },
  { v: 5, l: "5 giây một lần" },
  { v: 10, l: "10 giây một lần" },
];

function MonitorPanel({ stationCount }: { stationCount: number }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "admin";
  const [cfg, setCfg] = useState<{ enabled: boolean; intervalSeconds: number; scanning: string[] } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API_V1}/monitor/config`, { headers: getAuthHeaders(), cache: "no-store" });
      if (res.ok) setCfg(await res.json());
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  const save = async (patch: Partial<{ enabled: boolean; intervalSeconds: number }>) => {
    setBusy(true);
    try {
      const res = await fetch(`${API_V1}/monitor/config`, { method: "PUT", headers: getAuthHeaders(), body: JSON.stringify(patch) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.msg || `HTTP ${res.status}`);
      setCfg(data);
      setTimeout(load, 11000);
    } catch (err: any) {
      toast({ title: "Không lưu được", description: err?.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (!cfg) return null;
  return (
    <div className={cn("flex flex-col gap-4 rounded-xl border p-5 md:flex-row md:items-center md:justify-between", cfg.enabled ? "border-[#B7E1C8] bg-[#F3FAF6]" : "border-border bg-card")}>
      <div className="max-w-2xl">
        <p className="font-medium">
          Giám sát liên tục {cfg.enabled ? <span className="text-[#18794E]">đang bật</span> : <span className="text-muted-foreground">đang tắt</span>}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {cfg.enabled
            ? `Máy chủ tự quét ${cfg.scanning.length}/${stationCount} trạm phát video, kể cả khi không ai mở trang. Thấy ong bắp cày là lưu và gửi cảnh báo.`
            : "Khi tắt, trạm phát video chỉ được nhận diện lúc có người mở xem. Bật lên để máy chủ tự canh mọi trạm. Mỗi trạm cần một phần sức xử lý của máy chủ."}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <select
          value={cfg.intervalSeconds}
          onChange={(e) => save({ intervalSeconds: Number(e.target.value) })}
          disabled={!isAdmin || busy}
          className="rounded-lg border border-input bg-background px-3 py-2 text-sm disabled:opacity-60"
          aria-label="Tần suất quét"
        >
          {INTERVALS.map((i) => (
            <option key={i.v} value={i.v}>
              Quét {i.l}
            </option>
          ))}
          {!INTERVALS.some((i) => i.v === cfg.intervalSeconds) && <option value={cfg.intervalSeconds}>Quét {cfg.intervalSeconds} giây một lần</option>}
        </select>
        <Switch checked={cfg.enabled} onChange={(v) => save({ enabled: v })} label="Giám sát liên tục" disabled={!isAdmin || busy} />
      </div>
    </div>
  );
}
