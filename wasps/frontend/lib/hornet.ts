/**
 * Nguồn dữ liệu và cách gọi tên dùng chung cho cả trang công khai lẫn trang quản trị.
 * Mọi con số trên giao diện đều lấy từ backend qua các hàm ở đây; không có số liệu viết sẵn.
 */
import { API_BASE, API_V1, getAuthHeaders, resolveMediaUrl } from "@/lib/api-config";

// ─── Mức độ ──────────────────────────────────────────────────────────────────
export type Level = "danger" | "watch" | "low" | "good";

export const LEVELS: Record<Level, { label: string; color: string; bg: string }> = {
  danger: { label: "Nguy hiểm", color: "#B42318", bg: "#FEF0EE" },
  watch: { label: "Cần theo dõi", color: "#B54708", bg: "#FEF4E6" },
  low: { label: "Ít nguy hiểm", color: "#5D5A54", bg: "#F2F1EE" },
  good: { label: "Có lợi", color: "#18794E", bg: "#EAF6EF" },
};

// ─── Bảy loài ────────────────────────────────────────────────────────────────
export interface SpeciesGuide {
  key: string;
  name: string;
  scientific: string;
  level: Level;
  size: string;
  image: string;
  /** Một câu để nhận ra loài này bằng mắt. */
  look: string;
  /** Vì sao người nuôi ong cần quan tâm. */
  why: string;
  /** Việc nên làm khi trạm báo. */
  todo: string;
}

export const SPECIES: SpeciesGuide[] = [
  {
    key: "Vespa_velutina",
    name: "Ong bắp cày chân vàng",
    scientific: "Vespa velutina",
    level: "danger",
    size: "20–30 mm",
    image: "/images/species/vespa-velutina.jpg",
    look: "Ngực đen, bụng sẫm với một dải vàng cam ở đốt thứ tư, cuối chân màu vàng.",
    why: "Bay lơ lửng ngay trước cửa tổ để bắt ong thợ đang về. Đàn bị vây lâu ngày sẽ ngừng đi lấy mật và yếu dần.",
    todo: "Thu hẹp cửa tổ, đặt bẫy quanh trại và tìm tổ của chúng trong bán kính vài trăm mét.",
  },
  {
    key: "Vespa_mandarinia",
    name: "Ong bắp cày khổng lồ",
    scientific: "Vespa mandarinia",
    level: "danger",
    size: "35–55 mm",
    image: "/images/species/vespa-mandarinia.jpg",
    look: "To hơn hẳn các loài khác, đầu rộng màu vàng cam, bụng có khoang nâu đen và vàng.",
    why: "Một con trinh sát đánh dấu tổ rồi cả bầy kéo đến. Vài chục con có thể diệt cả một đàn ong trong vài giờ.",
    todo: "Xử lý ngay từ con đầu tiên: che chắn cửa tổ và báo cho người có kinh nghiệm diệt tổ.",
  },
  {
    key: "Vespa_tropica",
    name: "Ong vò vẽ dải vàng",
    scientific: "Vespa tropica",
    level: "danger",
    size: "24–32 mm",
    image: "/images/species/vespa-tropica.jpg",
    look: "Thân đen tuyền, một dải vàng cam rất rộng ở gần gốc bụng.",
    why: "Loài bản địa hay gặp ở vườn cây ăn quả Việt Nam, chuyên bắt ong mật và ấu trùng.",
    todo: "Lắp lồng chắn trước cửa thùng và tìm, di dời tổ ở gần trại.",
  },
  {
    key: "Vespa_crabro",
    name: "Ong bắp cày châu Âu",
    scientific: "Vespa crabro",
    level: "watch",
    size: "25–35 mm",
    image: "/images/species/vespa-crabro.jpg",
    look: "Đầu và ngực nâu đỏ, bụng vàng với các vệt đen hình giọt nước.",
    why: "Ít khi tấn công đàn khoẻ nhưng hay bắt ong lẻ, kể cả ban đêm vì bị đèn thu hút.",
    todo: "Theo dõi số lần xuất hiện, tắt đèn gần trại vào ban đêm.",
  },
  {
    key: "Vespula_sp",
    name: "Ong vàng, ong đất",
    scientific: "Vespula sp.",
    level: "low",
    size: "10–16 mm",
    image: "/images/species/vespula.jpg",
    look: "Nhỏ, ít lông, vàng chanh xen hoa văn đen sắc nét.",
    why: "Thích đồ ngọt, có thể lẻn vào thùng ong yếu để cướp mật vào cuối mùa.",
    todo: "Dọn mật và nước đường rơi vãi, thu hẹp cửa ở các đàn yếu.",
  },
  {
    key: "Apis_mellifera",
    name: "Ong mật",
    scientific: "Apis mellifera, Apis cerana",
    level: "good",
    size: "10–15 mm",
    image: "/images/species/apis-mellifera.jpg",
    look: "Lông tơ vàng nâu phủ ngực, bụng sọc nâu hổ phách dịu.",
    why: "Chính là đàn ong cần bảo vệ. Mô hình phải nhận đúng ong mật để không báo động nhầm.",
    todo: "Không cần làm gì. Trạm chỉ ghi nhận để biết đàn vẫn hoạt động.",
  },
  {
    key: "Bombus_sp",
    name: "Ong nghệ",
    scientific: "Bombus sp.",
    level: "good",
    size: "15–25 mm",
    image: "/images/species/bombus.jpg",
    look: "Tròn mập, lông dày đen xen vàng hoặc trắng, bay kêu vo vo.",
    why: "Côn trùng thụ phấn hiền lành, không tấn công ong mật.",
    todo: "Không cần làm gì.",
  },
];

const FALLBACK_SPECIES: SpeciesGuide = {
  key: "unknown",
  name: "Chưa rõ loài",
  scientific: "",
  level: "low",
  size: "",
  image: "/images/species/apis-mellifera-2.jpg",
  look: "",
  why: "",
  todo: "",
};

/** Nhận cả key ("Vespa_velutina"), tên khoa học hay tên có dấu gạch dưới. */
export function speciesOf(raw?: string | null): SpeciesGuide {
  if (!raw) return FALLBACK_SPECIES;
  const s = raw.toLowerCase();
  const pick = (k: string) => SPECIES.find((x) => x.key === k)!;
  if (s.includes("velutina")) return pick("Vespa_velutina");
  if (s.includes("mandarinia")) return pick("Vespa_mandarinia");
  if (s.includes("tropica")) return pick("Vespa_tropica");
  if (s.includes("crabro")) return pick("Vespa_crabro");
  if (s.includes("vespula")) return pick("Vespula_sp");
  if (s.includes("apis")) return pick("Apis_mellifera");
  if (s.includes("bombus")) return pick("Bombus_sp");
  return { ...FALLBACK_SPECIES, name: raw.replace(/_/g, " ") };
}

// ─── Nhật ký phát hiện ───────────────────────────────────────────────────────
export interface DetectionItem {
  species: string;
  scientificName?: string;
  commonName?: string;
  confidence: number;
  isBeneficial?: boolean;
  severity?: string;
}

export interface HistoryEvent {
  id: string;
  timestamp: string;
  source: string;
  count: number;
  overallSeverity: string;
  dominantSpecies: string | null;
  cameraId: string;
  cameraName: string;
  location: string;
  temperature: number | null;
  humidity: number | null;
  thumbnail: string | null;
  annotatedUrl: string | null;
  detections: DetectionItem[];
}

export function eventLevel(ev: Pick<HistoryEvent, "overallSeverity" | "detections" | "dominantSpecies">): Level {
  const dets = ev.detections || [];
  if (dets.length > 0 && dets.every((d) => d.isBeneficial)) return "good";
  if (ev.overallSeverity === "critical") return "danger";
  if (ev.overallSeverity === "warning") return "watch";
  const sp = speciesOf(ev.dominantSpecies);
  return sp.level === "good" ? "good" : "low";
}

export function isThreat(ev: HistoryEvent) {
  const l = eventLevel(ev);
  return l === "danger" || l === "watch";
}

export function eventImage(ev: HistoryEvent, prefer: "annotated" | "raw" = "annotated") {
  const path = prefer === "annotated" ? ev.annotatedUrl || ev.thumbnail : ev.thumbnail || ev.annotatedUrl;
  return resolveMediaUrl(path) || speciesOf(ev.dominantSpecies).image;
}

export function topConfidence(ev: HistoryEvent) {
  const c = Math.max(0, ...(ev.detections || []).map((d) => d.confidence || 0));
  return Math.round(c);
}

export const SOURCE_LABEL: Record<string, string> = {
  stream: "Camera trạm",
  iot: "Raspberry Pi gửi ảnh",
  image: "Ảnh tải lên",
  webcam: "Video tải lên",
};

export async function fetchHistory(perPage = 300): Promise<HistoryEvent[]> {
  const res = await fetch(`${API_BASE}/history?per_page=${perPage}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// ─── Trạm camera ─────────────────────────────────────────────────────────────
export type SourceType = "rtsp" | "usb" | "file" | "iot" | "missing";

export interface Station {
  id: string;
  name: string;
  location: string;
  device: string;
  sourceType: SourceType;
  source: string;
  videoUrl: string | null;
  streamUrl: string;
  thumbnailUrl: string;
  status: string;
  online: boolean;
  /** Có phát video được không (Raspberry Pi chỉ gửi ảnh). */
  streamable: boolean;
  events24h: number;
  threats24h: number;
  lastEventAt: string | null;
  lastSeverity: string | null;
  lastSpecies: string | null;
  lastImage: string | null;
  temperature: number | null;
  humidity: number | null;
}

export const SOURCE_TYPE_LABEL: Record<SourceType, string> = {
  rtsp: "Camera IP (RTSP)",
  usb: "Camera gắn vào máy chủ",
  file: "Video mẫu",
  iot: "Raspberry Pi gửi ảnh",
  missing: "Không tìm thấy nguồn",
};

export async function fetchStations(): Promise<Station[]> {
  const res = await fetch(`${API_V1}/garden/stations`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data: Station[] = await res.json();
  return data.map((s) => ({
    ...s,
    streamUrl: resolveMediaUrl(s.streamUrl),
    thumbnailUrl: resolveMediaUrl(s.thumbnailUrl),
    videoUrl: s.videoUrl ? resolveMediaUrl(s.videoUrl) : null,
    lastImage: s.lastImage ? resolveMediaUrl(s.lastImage) : null,
  }));
}

/** "Trạm 01 – Cửa tổ trung tâm" → { code: "Trạm 01", title: "Cửa tổ trung tâm" } */
export function splitStationName(name?: string | null) {
  const raw = (name || "").trim();
  const m = raw.match(/^(Trạm\s*\d+)\s*[–\-·:]\s*(.+)$/i);
  if (m) return { code: m[1], title: m[2] };
  return { code: "", title: raw || "Trạm chưa đặt tên" };
}

// ─── Mô hình ─────────────────────────────────────────────────────────────────
export interface ModelInfo {
  weightsPath: string;
  weightsSizeMb: number;
  loadedAt: string;
  classes: Record<string, string>;
  classCount: number;
  metrics: {
    mAP50?: number;
    mAP50_95?: number;
    precision?: number;
    recall?: number;
    epochs_trained?: number;
    imgsz?: number;
    specialist_3class_mAP50?: number;
    per_class_test_metrics?: Record<string, { precision?: number; recall?: number; mAP50?: number }>;
  };
  colabNotebookUrl?: string;
}

export async function fetchModelInfo(): Promise<ModelInfo | null> {
  try {
    const res = await fetch(`${API_V1}/model/info`, { cache: "no-store" });
    return res.ok ? res.json() : null;
  } catch {
    return null;
  }
}

// ─── Cài đặt thông báo (chỉ admin) ───────────────────────────────────────────
export interface NotifyConfig {
  telegramEnabled: boolean;
  telegramChatId: string;
  telegramTokenMasked: string;
  hasTelegramToken: boolean;
  tokenSource: "db" | "env" | "none";
  minSeverity: "warning" | "critical";
  cooldownSeconds: number;
  lastTelegram: { ok: boolean | null; at: string | null; error: string | null };
  liveListeners: number;
}

export async function fetchNotifyConfig(): Promise<NotifyConfig> {
  const res = await fetch(`${API_V1}/notify/config`, { headers: getAuthHeaders(), cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.msg || `HTTP ${res.status}`);
  return data;
}

// ─── Định dạng ───────────────────────────────────────────────────────────────
export function pct(v?: number | null, digits = 1) {
  return typeof v === "number" ? `${(v * 100).toFixed(digits).replace(".", ",")}%` : "—";
}

export function formatDateTime(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatTime(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

export function timeAgo(iso?: string | null) {
  if (!iso) return "chưa có";
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "vừa xong";
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} ngày trước`;
  return new Date(iso).toLocaleDateString("vi-VN");
}

export function isSameDay(iso: string, ref = new Date()) {
  const d = new Date(iso);
  return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth() && d.getDate() === ref.getDate();
}
