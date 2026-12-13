import { API_BASE, resolveMediaUrl } from "@/lib/api-config";

export type Detection = {
  id: string;
  cameraId: string;
  cameraName: string;
  species: string;
  commonName: string;
  confidence: number;
  timestamp: string;
  temperature: number;
  humidity: number;
  severity: "critical" | "warning" | "info";
  isBeneficial?: boolean;
  image: string;
  thumbnail: string;
  actionTaken: string;
  description: string;
  solution: string;
};

interface BackendDetectionEntry {
  species: string;
  scientificName?: string;
  commonName: string;
  confidence: number;
  risk: string;
  severity: "critical" | "warning" | "info";
  isBeneficial?: boolean;
  description: string;
  solution: string;
  actionTaken: string;
}

interface BackendEvent {
  id: string;
  timestamp: string;
  source: string;
  count: number;
  overallSeverity: "critical" | "warning" | "info";
  dominantSpecies: string | null;
  detections: BackendDetectionEntry[];
  cameraId: string;
  cameraName: string;
  location: string;
  temperature?: number | null;
  humidity?: number | null;
  thumbnail: string | null;
  annotatedUrl?: string | null;
}

const SPECIES_LABEL_MAP: Record<string, string> = {
  Vespa_velutina: "Vespa velutina",
  Vespa_crabro: "Vespa crabro",
  Vespa_mandarinia: "Vespa mandarinia",
  Vespa_tropica: "Vespa tropica",
  Vespula_sp: "Vespula sp.",
  Apis_mellifera: "Apis mellifera",
  Bombus_sp: "Bombus sp.",
};

function normaliseSpecies(raw: string): string {
  return SPECIES_LABEL_MAP[raw] ?? raw.replace(/_/g, " ");
}

function deterministicMetric(seed: string, base: number, span: number): number {
  let acc = 0;
  for (let i = 0; i < seed.length; i++) acc = (acc * 31 + seed.charCodeAt(i)) % 1000;
  return Math.round((base + (acc % (span * 10)) / 10) * 10) / 10;
}

const PLACEHOLDER_IMAGE =
  "https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=800&q=80";

function backendEventToDetections(event: BackendEvent): Detection[] {
  const bestImg = resolveMediaUrl(event.annotatedUrl || event.thumbnail) || PLACEHOLDER_IMAGE;
  const thumbImg = resolveMediaUrl(event.thumbnail || event.annotatedUrl) || PLACEHOLDER_IMAGE;

  return (event.detections || []).map((d, i) => ({
    id: `${event.id}-${i}`,
    cameraId: event.cameraId,
    cameraName: event.cameraName,
    species: normaliseSpecies(d.species),
    commonName: d.commonName,
    confidence: d.confidence,
    timestamp: event.timestamp,
    temperature: event.temperature ?? deterministicMetric(event.id + i, 27, 7),
    humidity: event.humidity ?? deterministicMetric(event.id + "h" + i, 64, 20),
    severity: d.severity,
    isBeneficial: d.isBeneficial,
    image: bestImg,
    thumbnail: thumbImg,
    actionTaken: d.actionTaken,
    description: d.description,
    solution: d.solution,
  }));
}

export const mockDetections: Detection[] = [
  {
    id: "det-001",
    cameraId: "camera-1",
    cameraName: "Trạm 01 - Cửa Tổ Ong Trung Tâm",
    species: "Vespa velutina",
    commonName: "Ong bắp cày chân vàng châu Á (Asian Hornet)",
    confidence: 94.8,
    timestamp: "2026-12-12T09:45:00+07:00",
    temperature: 31.4,
    humidity: 72.5,
    severity: "critical",
    isBeneficial: false,
    image: PLACEHOLDER_IMAGE,
    thumbnail: PLACEHOLDER_IMAGE,
    actionTaken: "Đã kích hoạt sóng âm xua đuổi 18 kHz & gửi cảnh báo Telegram",
    description: "Phát hiện ong bắp cày chân vàng châu Á bay lơ lửng săn ong mật trước cửa tổ.",
    solution: "Kiểm tra lưới chắn cửa tổ 5.5 mm và duy trì bẫy mồi chọn lọc quanh trại ong.",
  },
];

export const getDetections = async (): Promise<Detection[]> => {
  try {
    const res = await fetch(`${API_BASE}/history?per_page=80`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const events: BackendEvent[] = await res.json();
    const fromBackend = events.flatMap(backendEventToDetections);
    return fromBackend.length > 0 ? fromBackend : mockDetections;
  } catch {
    return mockDetections;
  }
};
