"use client";

import { useEffect, useState } from "react";
import { API_V1, getAuthHeaders } from "@/lib/api-config";
import { SourceType, Station } from "@/lib/hornet";
import { Btn, Field, Modal, inputClass } from "@/components/admin/admin-ui";
import { cn } from "@/lib/utils";

const KINDS: { id: Exclude<SourceType, "missing">; label: string; hint: string }[] = [
  { id: "rtsp", label: "Camera IP", hint: "Camera có địa chỉ RTSP. Máy chủ đọc hình liên tục và nhận diện." },
  { id: "iot", label: "Raspberry Pi gửi ảnh", hint: "Pi tự chụp và gửi ảnh lên máy chủ. Trạm không phát video." },
  { id: "usb", label: "Camera cắm vào máy chủ", hint: "Webcam USB cắm trực tiếp vào máy chạy backend." },
  { id: "file", label: "Video mẫu", hint: "Tệp video trong thư mục backend/uploads, dùng để trình diễn." },
];

function detectKind(source: string): Exclude<SourceType, "missing"> {
  const s = source.trim();
  if (s.toLowerCase() === "iot") return "iot";
  if (/^\d+$/.test(s)) return "usb";
  if (/^(rtsps?|https?):\/\//i.test(s)) return "rtsp";
  return "file";
}

export default function StationForm({
  open,
  station,
  onClose,
  onSaved,
  onError,
}: {
  open: boolean;
  station?: Station | null;
  onClose: () => void;
  onSaved: (id: string) => void;
  onError: (message: string) => void;
}) {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [device, setDevice] = useState("");
  const [kind, setKind] = useState<Exclude<SourceType, "missing">>("rtsp");
  const [source, setSource] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setProblem(null);
    if (station) {
      setName(station.name);
      setLocation(station.location);
      setDevice(station.device);
      const k = detectKind(station.source);
      setKind(k);
      setSource(k === "iot" ? "" : station.source);
      setEnabled(station.status !== "offline");
    } else {
      setName("");
      setLocation("");
      setDevice("");
      setKind("rtsp");
      setSource("");
      setEnabled(true);
    }
  }, [open, station]);

  const sourceValue = kind === "iot" ? "iot" : source.trim();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setProblem("Nhập tên trạm.");
    if (kind === "rtsp" && !/^(rtsps?|https?):\/\//i.test(sourceValue)) return setProblem("Địa chỉ camera phải bắt đầu bằng rtsp:// hoặc http://");
    if (kind === "usb" && !/^\d+$/.test(sourceValue)) return setProblem("Số thứ tự camera là một con số, thường là 0.");
    if (kind === "file" && !sourceValue) return setProblem("Nhập tên tệp video.");
    setSaving(true);
    setProblem(null);
    try {
      const body = {
        name: name.trim(),
        location: location.trim() || "Khu vực trại ong",
        model: device.trim() || KINDS.find((k) => k.id === kind)!.label,
        rtsp_url: sourceValue,
        status: enabled ? "online" : "offline",
      };
      const res = await fetch(station ? `${API_V1}/cameras/${station.id}` : `${API_V1}/cameras`, {
        method: station ? "PUT" : "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.msg || `HTTP ${res.status}`);
      onSaved(data.id || station?.id);
    } catch (err: any) {
      onError(err?.message || "Không lưu được");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title={station ? "Sửa trạm" : "Thêm trạm"} onClose={onClose} size="lg">
      <form onSubmit={submit} className="grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <Field label="Tên trạm" hint="Nên có số trạm ở đầu để dễ tìm, ví dụ Trạm 09 – Cửa tổ dãy C.">
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Trạm 09 – Cửa tổ dãy C" autoFocus />
          </Field>
          <Field label="Vị trí">
            <input className={inputClass} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Khu C, cạnh hàng rào phía tây" />
          </Field>
          <Field label="Thiết bị" hint="Không bắt buộc. Ghi để dễ bảo trì.">
            <input className={inputClass} value={device} onChange={(e) => setDevice(e.target.value)} placeholder="Raspberry Pi 4 + camera CSI" />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="h-4 w-4 accent-[#1B1A17]" />
            Trạm đang hoạt động
          </label>
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium">Hình lấy từ đâu</p>
            <div className="mt-1.5 space-y-2">
              {KINDS.map((k) => (
                <label
                  key={k.id}
                  className={cn("flex cursor-pointer gap-3 rounded-lg border p-3", kind === k.id ? "border-foreground" : "border-border hover:bg-secondary")}
                >
                  <input type="radio" name="kind" checked={kind === k.id} onChange={() => setKind(k.id)} className="mt-1 accent-[#1B1A17]" />
                  <span>
                    <span className="block text-sm font-medium">{k.label}</span>
                    <span className="block text-xs text-muted-foreground">{k.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
          {kind === "rtsp" && (
            <Field label="Địa chỉ camera">
              <input className={inputClass} value={source} onChange={(e) => setSource(e.target.value)} placeholder="rtsp://admin:matkhau@192.168.1.20:554/stream1" />
            </Field>
          )}
          {kind === "usb" && (
            <Field label="Số thứ tự camera" hint="Camera đầu tiên cắm vào máy là 0.">
              <input className={inputClass} value={source} onChange={(e) => setSource(e.target.value)} placeholder="0" />
            </Field>
          )}
          {kind === "file" && (
            <Field label="Tên tệp video">
              <input className={inputClass} value={source} onChange={(e) => setSource(e.target.value)} placeholder="cam4.mp4" />
            </Field>
          )}
          {kind === "iot" && (
            <p className="rounded-lg bg-secondary px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
              Sau khi lưu, mở trang của trạm để xem đoạn mã cấu hình cho Raspberry Pi.
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border pt-4 md:col-span-2">
          <p className="text-sm text-[#B42318]">{problem}</p>
          <div className="flex gap-2">
            <Btn type="button" onClick={onClose}>
              Huỷ
            </Btn>
            <Btn type="submit" variant="primary" disabled={saving}>
              {saving ? "Đang lưu…" : station ? "Lưu" : "Thêm trạm"}
            </Btn>
          </div>
        </div>
      </form>
    </Modal>
  );
}
