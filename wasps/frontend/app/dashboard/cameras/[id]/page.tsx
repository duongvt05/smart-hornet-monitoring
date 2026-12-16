"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useNotifications } from "@/lib/hooks/use-notifications";
import { API_BASE, API_V1, getAuthHeaders } from "@/lib/api-config";
import {
  HistoryEvent,
  SOURCE_TYPE_LABEL,
  Station,
  eventImage,
  eventLevel,
  fetchHistory,
  fetchStations,
  formatDateTime,
  speciesOf,
  splitStationName,
  timeAgo,
  topConfidence,
} from "@/lib/hornet";
import { Btn, EmptyState, LevelBadge, Modal, Notice, PageHeader, Panel, StatusDot } from "@/components/admin/admin-ui";
import StationForm from "@/components/admin/station-form";
import { cn } from "@/lib/utils";

/** Ẩn mật khẩu trong địa chỉ rtsp://user:pass@host */
function maskSource(src: string) {
  return src.replace(/(\/\/[^:/@]+:)[^@]+@/, "$1••••@");
}

export default function StationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const { notifications } = useNotifications();

  const [station, setStation] = useState<Station | null>(null);
  const [events, setEvents] = useState<HistoryEvent[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [streamState, setStreamState] = useState<"loading" | "playing" | "failed">("loading");
  const [watching, setWatching] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    try {
      const [stations, history] = await Promise.all([fetchStations(), fetchHistory(500)]);
      setStation(stations.find((s) => s.id === id) || null);
      setEvents(history.filter((e) => e.cameraId === id));
    } catch {
      setStation(null);
    } finally {
      setLoaded(true);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (notifications.length) load();
  }, [notifications.length, load]);

  const stats = useMemo(() => {
    const since = Date.now() - 7 * 24 * 3600e3;
    const week = events.filter((e) => new Date(e.timestamp).getTime() >= since);
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (6 - i));
      const next = new Date(d);
      next.setDate(d.getDate() + 1);
      const list = week.filter((e) => {
        const t = new Date(e.timestamp);
        return t >= d && t < next;
      });
      return { d, total: list.length, danger: list.filter((e) => eventLevel(e) === "danger").length };
    });
    return { week: week.length, days };
  }, [events]);

  const setStatus = async (online: boolean) => {
    if (!station) return;
    const res = await fetch(`${API_V1}/cameras/${station.id}`, {
      method: "PUT",
      headers: getAuthHeaders(),
      body: JSON.stringify({ status: online ? "online" : "offline" }),
    });
    if (res.ok) {
      toast({ title: online ? "Đã bật trạm" : "Đã tắt trạm" });
      load();
    } else {
      const data = await res.json().catch(() => ({}));
      toast({ title: "Không đổi được trạng thái", description: data.error || data.msg, variant: "destructive" });
    }
  };

  const remove = async () => {
    if (!station) return;
    const res = await fetch(`${API_V1}/cameras/${station.id}`, { method: "DELETE", headers: getAuthHeaders() });
    if (res.ok) {
      toast({ title: "Đã xoá trạm" });
      router.push("/dashboard/cameras");
    } else {
      const data = await res.json().catch(() => ({}));
      toast({ title: "Không xoá được", description: data.error || data.msg, variant: "destructive" });
    }
  };

  const back = (
    <Link href="/dashboard/cameras" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-4 w-4" /> Camera vườn
    </Link>
  );

  if (!loaded) return <p className="py-16 text-center text-sm text-muted-foreground">Đang tải…</p>;
  if (!station) {
    return (
      <div>
        <PageHeader title="Không tìm thấy trạm" back={back} />
        <Panel>
          <EmptyState title="Trạm này không còn tồn tại">Có thể trạm đã bị xoá.</EmptyState>
        </Panel>
      </div>
    );
  }

  const n = splitStationName(station.name);
  const maxDay = Math.max(1, ...stats.days.map((d) => d.total));

  return (
    <div>
      <PageHeader
        back={back}
        title={n.title}
        description={`${n.code ? `${n.code} · ` : ""}${station.location}`}
        actions={
          <>
            <Btn onClick={() => setEditOpen(true)}>Sửa</Btn>
            <Btn onClick={() => setStatus(!station.online)}>{station.status === "offline" ? "Bật trạm" : "Tắt trạm"}</Btn>
            <Btn variant="danger" onClick={() => setConfirmDelete(true)}>
              Xoá
            </Btn>
          </>
        }
      />

      {station.sourceType === "missing" && (
        <div className="mb-6">
          <Notice tone="danger">
            Không tìm thấy nguồn hình <code>{station.source || "(trống)"}</code>. Bấm Sửa để nhập lại địa chỉ camera.
          </Notice>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* ─── Hình trực tiếp ─── */}
        <div className="min-w-0 space-y-6">
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
              <p className="text-sm font-medium">{station.streamable ? "Hình trực tiếp, đã nhận diện" : "Ảnh gần nhất"}</p>
              {station.streamable && station.online && (
                <button onClick={() => setWatching((v) => !v)} className="text-sm text-muted-foreground hover:text-foreground">
                  {watching ? "Dừng xem" : "Xem tiếp"}
                </button>
              )}
            </div>
            <div className="relative aspect-video bg-[#111110]">
              {station.streamable && station.online && watching ? (
                <>
                  {streamState !== "playing" && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={station.thumbnailUrl} alt="" className="absolute inset-0 h-full w-full object-contain opacity-40" />
                      <p className="absolute inset-0 flex items-center justify-center text-sm text-white">
                        {streamState === "failed" ? "Không mở được camera" : "Đang mở camera…"}
                      </p>
                    </>
                  )}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={station.streamUrl}
                    alt={`Hình trực tiếp ${station.name}`}
                    onLoad={() => setStreamState("playing")}
                    onError={() => setStreamState("failed")}
                    className="absolute inset-0 h-full w-full object-contain"
                  />
                </>
              ) : (station.streamable ? station.thumbnailUrl : station.lastImage) ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={station.streamable ? station.thumbnailUrl : station.lastImage || ""}
                    onError={(e) => (e.currentTarget.style.visibility = "hidden")}
                    alt=""
                    className={cn("absolute inset-0 h-full w-full object-contain", !station.online && "opacity-40 grayscale")}
                  />
                  {!station.online && (
                    <p className="absolute inset-0 flex items-center justify-center text-sm text-white">Trạm đang tắt</p>
                  )}
                </>
              ) : (
                <p className="absolute inset-0 flex items-center justify-center text-sm text-[#C9C6BF]">Chưa có ảnh nào từ trạm này</p>
              )}
            </div>
          </div>

          {/* ─── 7 ngày ─── */}
          <Panel title="7 ngày qua" description={`${stats.week} lần ghi nhận`}>
            <div className="flex h-32 items-end gap-3">
              {stats.days.map((d) => (
                <div key={d.d.toISOString()} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="text-xs tabular-nums text-muted-foreground">{d.total || ""}</span>
                  <div className="flex w-full max-w-[40px] flex-col justify-end overflow-hidden rounded-md bg-secondary" style={{ height: `${(d.total / maxDay) * 80 + 4}%` }}>
                    <div className="w-full bg-[#B42318]" style={{ height: d.total ? `${(d.danger / d.total) * 100}%` : 0 }} />
                    <div className="w-full flex-1 bg-[#E8A317]" style={{ display: d.total - d.danger > 0 ? "block" : "none" }} />
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {d.d.toLocaleDateString("vi-VN", { weekday: "short" }).replace("Th ", "T")}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#B42318]" />Nguy hiểm</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#E8A317]" />Loài khác</span>
            </div>
          </Panel>

          {/* ─── Lịch sử ─── */}
          <Panel
            title="Lịch sử của trạm"
            action={
              <Link href={`/dashboard/detection-history?station=${station.id}`} className="text-sm link-underline">
                Mở trong nhật ký
              </Link>
            }
            bodyClassName="p-0"
          >
            {events.length === 0 ? (
              <EmptyState title="Chưa có lần ghi nhận nào" />
            ) : (
              <ul className="divide-y divide-border">
                {events.slice(0, 8).map((ev) => {
                  const sp = speciesOf(ev.dominantSpecies);
                  return (
                    <li key={ev.id}>
                      <Link href={`/dashboard/detection-history?id=${ev.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-secondary">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={eventImage(ev)} onError={(e) => (e.currentTarget.src = sp.image)} alt="" className="h-11 w-16 shrink-0 rounded-md object-cover" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{sp.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatDateTime(ev.timestamp)} · chắc chắn {topConfidence(ev)}%
                          </p>
                        </div>
                        <LevelBadge level={eventLevel(ev)} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>

        {/* ─── Thông tin ─── */}
        <div className="space-y-6">
          <Panel title="Thông tin trạm">
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Trạng thái</dt>
                <dd>
                  <StatusDot tone={station.online ? "ok" : "off"} label={station.online ? "Hoạt động" : station.sourceType === "missing" ? "Mất nguồn" : "Tắt"} />
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Loại nguồn</dt>
                <dd className="text-right">{SOURCE_TYPE_LABEL[station.sourceType]}</dd>
              </div>
              {station.sourceType !== "iot" && (
                <div>
                  <dt className="text-muted-foreground">Nguồn hình</dt>
                  <dd className="mt-1 break-all rounded-md bg-secondary px-2 py-1 font-mono text-xs">{maskSource(station.source) || "—"}</dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Thiết bị</dt>
                <dd className="text-right">{station.device || "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Mã trạm</dt>
                <dd className="font-mono text-xs">{station.id}</dd>
              </div>
            </dl>
          </Panel>

          <Panel title="24 giờ qua">
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-muted-foreground">Lần ghi nhận</dt>
                <dd className="mt-0.5 text-2xl font-semibold tabular-nums">{station.events24h}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Có ong bắp cày</dt>
                <dd className="mt-0.5 text-2xl font-semibold tabular-nums" style={{ color: station.threats24h ? "#B42318" : undefined }}>
                  {station.threats24h}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-muted-foreground">Lần cuối</dt>
                <dd className="mt-0.5">{station.lastEventAt ? `${timeAgo(station.lastEventAt)}, ${speciesOf(station.lastSpecies).name.toLowerCase()}` : "Chưa có"}</dd>
              </div>
              {station.temperature != null && (
                <div className="col-span-2">
                  <dt className="text-muted-foreground">Nhiệt độ, độ ẩm gần nhất</dt>
                  <dd className="mt-0.5">
                    {station.temperature}°C{station.humidity != null ? `, ${station.humidity}%` : ""}
                  </dd>
                </div>
              )}
            </dl>
          </Panel>

          {station.sourceType === "iot" && (
            <Panel title="Chạy trên Raspberry Pi" description="Dùng tệp codeRaspberryPi4/detectAllConf.py trong mã nguồn.">
              <pre className="overflow-x-auto rounded-lg bg-[#1B1A17] p-3 text-xs leading-relaxed text-[#E8E6E1]">
{`python3 detectAllConf.py \\
  --backend-url ${API_BASE} \\
  --camera-id ${station.id} \\
  --camera-name "${station.name}" \\
  --location "${station.location}"`}
              </pre>
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                Mã trạm phải đúng như trên để ảnh được ghi vào trạm này. Đổi địa chỉ máy chủ nếu Pi không chạy cùng máy.
              </p>
            </Panel>
          )}
        </div>
      </div>

      <StationForm
        open={editOpen}
        station={station}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          setEditOpen(false);
          setStreamState("loading");
          toast({ title: "Đã lưu thay đổi" });
          load();
        }}
        onError={(m) => toast({ title: "Không lưu được", description: m, variant: "destructive" })}
      />

      <Modal open={confirmDelete} title="Xoá trạm này?" onClose={() => setConfirmDelete(false)}>
        <p className="text-sm">
          Trạm <strong>{station.name}</strong> sẽ bị gỡ khỏi danh sách và không được quét nữa. Các lần ghi nhận cũ vẫn còn trong nhật ký.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn onClick={() => setConfirmDelete(false)}>Huỷ</Btn>
          <Btn variant="danger" onClick={remove}>
            Xoá trạm
          </Btn>
        </div>
      </Modal>
    </div>
  );
}
