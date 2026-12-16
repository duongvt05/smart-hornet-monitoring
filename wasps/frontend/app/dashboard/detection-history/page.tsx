"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/lib/hooks/use-notifications";
import { useToast } from "@/hooks/use-toast";
import { API_BASE, getAuthHeaders } from "@/lib/api-config";
import {
  HistoryEvent,
  LEVELS,
  Level,
  SOURCE_LABEL,
  SPECIES,
  eventImage,
  eventLevel,
  fetchHistory,
  formatDateTime,
  speciesOf,
  topConfidence,
} from "@/lib/hornet";
import { Btn, EmptyState, LevelBadge, Modal, Notice, PageHeader, Panel, inputClass } from "@/components/admin/admin-ui";
import { cn } from "@/lib/utils";

function HistoryContent() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { notifications, unread, markAllAsRead } = useNotifications();
  const params = useSearchParams();
  const router = useRouter();

  const [events, setEvents] = useState<HistoryEvent[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState<Level | "all">("all");
  const [species, setSpecies] = useState("all");
  const [station, setStation] = useState(params.get("station") || "all");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(40);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const selectedId = params.get("id");

  const load = useCallback(async () => {
    try {
      setEvents(await fetchHistory(1000));
      setError(null);
    } catch {
      setError("Không tải được nhật ký. Kiểm tra backend đang chạy.");
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (notifications.length) load();
  }, [notifications.length, load]);

  const stations = useMemo(() => {
    const m = new Map<string, string>();
    events.forEach((e) => m.set(e.cameraId, e.cameraName));
    return Array.from(m.entries()).sort((a, b) => a[1].localeCompare(b[1], "vi"));
  }, [events]);

  const counts = useMemo(() => {
    const c: Record<Level | "all", number> = { all: events.length, danger: 0, watch: 0, low: 0, good: 0 };
    events.forEach((e) => (c[eventLevel(e)] += 1));
    return c;
  }, [events]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((e) => {
      if (level !== "all" && eventLevel(e) !== level) return false;
      if (species !== "all" && speciesOf(e.dominantSpecies).key !== species) return false;
      if (station !== "all" && e.cameraId !== station) return false;
      if (q) {
        const sp = speciesOf(e.dominantSpecies);
        if (!`${sp.name} ${sp.scientific} ${e.cameraName} ${e.location}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [events, level, species, station, query]);

  const selected = selectedId ? events.find((e) => e.id === selectedId) || null : null;
  const openEvent = (id: string | null) => {
    const sp = new URLSearchParams(params.toString());
    if (id) sp.set("id", id);
    else sp.delete("id");
    router.replace(`/dashboard/detection-history${sp.toString() ? `?${sp}` : ""}`, { scroll: false });
  };

  const clearAll = async () => {
    setClearing(true);
    try {
      const res = await fetch(`${API_BASE}/history`, { method: "DELETE", headers: getAuthHeaders() });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.msg || `HTTP ${res.status}`);
      toast({ title: "Đã xoá toàn bộ nhật ký" });
      setConfirmClear(false);
      markAllAsRead();
      load();
    } catch (err: any) {
      toast({ title: "Không xoá được", description: err?.message, variant: "destructive" });
    } finally {
      setClearing(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Nhật ký phát hiện"
        description="Mọi lần các trạm nhận ra côn trùng, kèm ảnh chụp lúc đó."
        actions={
          <>
            <Btn onClick={load}>Tải lại</Btn>
            {user?.role === "admin" && events.length > 0 && (
              <Btn variant="danger" onClick={() => setConfirmClear(true)}>
                Xoá toàn bộ
              </Btn>
            )}
          </>
        }
      />

      {unread > 0 && (
        <div className="mb-6">
          <Notice tone="danger">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span>
                <strong>{unread} cảnh báo mới</strong> kể từ lần bạn xem trước.
              </span>
              <button onClick={markAllAsRead} className="text-left font-medium underline">
                Đánh dấu đã xem
              </button>
            </div>
          </Notice>
        </div>
      )}
      {error && (
        <div className="mb-6">
          <Notice tone="danger">{error}</Notice>
        </div>
      )}

      <Panel bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-border p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(["all", "danger", "watch", "low", "good"] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLevel(l)}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm transition-colors",
                  level === l ? "border-foreground bg-foreground text-background" : "border-border hover:bg-secondary"
                )}
              >
                {l === "all" ? "Tất cả" : LEVELS[l].label} <span className="tabular-nums opacity-70">{counts[l]}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm loài, trạm" className={cn(inputClass, "pl-9 sm:w-44")} />
            </div>
            <select value={species} onChange={(e) => setSpecies(e.target.value)} className={cn(inputClass, "sm:w-48")}>
              <option value="all">Mọi loài</option>
              {SPECIES.map((sp) => (
                <option key={sp.key} value={sp.key}>
                  {sp.name}
                </option>
              ))}
            </select>
            <select value={station} onChange={(e) => setStation(e.target.value)} className={cn(inputClass, "sm:w-52")}>
              <option value="all">Mọi trạm</option>
              {stations.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!loaded ? (
          <p className="py-14 text-center text-sm text-muted-foreground">Đang tải…</p>
        ) : filtered.length === 0 ? (
          <EmptyState title="Không có bản ghi">{events.length ? "Thử bỏ bớt bộ lọc." : "Các trạm chưa ghi nhận lần nào."}</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-4 py-2.5 font-medium">Ảnh</th>
                  <th className="px-4 py-2.5 font-medium">Loài</th>
                  <th className="px-4 py-2.5 font-medium">Trạm</th>
                  <th className="px-4 py-2.5 font-medium">Thời điểm</th>
                  <th className="px-4 py-2.5 font-medium">Chắc chắn</th>
                  <th className="px-4 py-2.5 font-medium">Mức độ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.slice(0, limit).map((ev) => {
                  const sp = speciesOf(ev.dominantSpecies);
                  return (
                    <tr key={ev.id} onClick={() => openEvent(ev.id)} className="cursor-pointer hover:bg-secondary">
                      <td className="px-4 py-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={eventImage(ev, "raw")} onError={(e) => (e.currentTarget.src = sp.image)} alt="" className="h-11 w-16 rounded-md object-cover" loading="lazy" />
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="font-medium">{sp.name}</p>
                        {ev.count > 1 && <p className="text-xs text-muted-foreground">{ev.count} con</p>}
                      </td>
                      <td className="px-4 py-2.5">
                        <p>{ev.cameraName}</p>
                        <p className="text-xs text-muted-foreground">{SOURCE_LABEL[ev.source] || ev.source}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 tabular-nums">{formatDateTime(ev.timestamp)}</td>
                      <td className="px-4 py-2.5 tabular-nums">{topConfidence(ev)}%</td>
                      <td className="px-4 py-2.5">
                        <LevelBadge level={eventLevel(ev)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {filtered.length > limit && (
          <div className="border-t border-border p-4 text-center">
            <Btn onClick={() => setLimit((l) => l + 40)}>Xem thêm ({filtered.length - limit})</Btn>
          </div>
        )}
      </Panel>

      <Modal open={!!selected} title="Chi tiết lần phát hiện" onClose={() => openEvent(null)} size="lg">
        {selected && (
          <div className="grid gap-6 md:grid-cols-[1.3fr_1fr]">
            <div className="overflow-hidden rounded-xl bg-[#111110]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={eventImage(selected)}
                onError={(e) => (e.currentTarget.src = speciesOf(selected.dominantSpecies).image)}
                alt=""
                className="max-h-[460px] w-full object-contain"
              />
            </div>
            <div className="text-sm">
              <LevelBadge level={eventLevel(selected)} />
              <h3 className="mt-3 text-xl">{speciesOf(selected.dominantSpecies).name}</h3>
              <p className="italic text-muted-foreground">{speciesOf(selected.dominantSpecies).scientific}</p>
              <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-border py-4">
                <div>
                  <dt className="text-muted-foreground">Trạm</dt>
                  <dd className="font-medium">
                    <Link href={`/dashboard/cameras/${selected.cameraId}`} className="hover:underline">
                      {selected.cameraName}
                    </Link>
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Thời điểm</dt>
                  <dd className="font-medium">{formatDateTime(selected.timestamp)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Nguồn ảnh</dt>
                  <dd className="font-medium">{SOURCE_LABEL[selected.source] || selected.source}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Nhiệt độ, độ ẩm</dt>
                  <dd className="font-medium">
                    {selected.temperature != null ? `${selected.temperature}°C` : "—"}
                    {selected.humidity != null ? `, ${selected.humidity}%` : ""}
                  </dd>
                </div>
              </dl>
              <p className="mt-4 font-medium">Mô hình thấy</p>
              <ul className="mt-2 space-y-1.5">
                {selected.detections.map((d, i) => (
                  <li key={i} className="flex justify-between gap-3">
                    <span>{speciesOf(d.species).name}</span>
                    <span className="tabular-nums text-muted-foreground">{Math.round(d.confidence)}%</span>
                  </li>
                ))}
              </ul>
              {eventLevel(selected) !== "good" && (
                <div className="mt-4 rounded-lg bg-secondary px-4 py-3">
                  <p className="font-medium">Nên làm</p>
                  <p className="mt-0.5 text-muted-foreground">{speciesOf(selected.dominantSpecies).todo}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={confirmClear} title="Xoá toàn bộ nhật ký?" onClose={() => setConfirmClear(false)}>
        <p className="text-sm">
          Toàn bộ {events.length} bản ghi và ảnh chụp sẽ bị xoá khỏi cơ sở dữ liệu và <strong>không khôi phục được</strong>.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn onClick={() => setConfirmClear(false)}>Huỷ</Btn>
          <Btn variant="danger" onClick={clearAll} disabled={clearing}>
            {clearing ? "Đang xoá…" : "Xoá vĩnh viễn"}
          </Btn>
        </div>
      </Modal>
    </div>
  );
}

export default function DetectionHistoryPage() {
  return (
    <Suspense fallback={<p className="py-14 text-center text-sm text-muted-foreground">Đang tải…</p>}>
      <HistoryContent />
    </Suspense>
  );
}
