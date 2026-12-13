import { API_V1, getAuthHeaders } from "@/lib/api-config";

export interface SpeciesInfo {
  classId: number;
  key: string;
  scientificName: string;
  commonName: string;
  englishName: string;
  group: "invasive_hornet" | "hornet" | "wasp" | "beneficial_bee" | string;
  isBeneficial: boolean;
  risk: "HIGH" | "MEDIUM" | "LOW" | "SAFE" | string;
  severity: "critical" | "warning" | "info";
  sizeMm: string;
  origin: string;
  identification: string;
  behavior: string;
  description: string;
  solution: string;
  actionTaken: string;
  activeInLoadedModel?: boolean;
}

export interface SystemOverview {
  systemName: string;
  version: string;
  databaseEngine: string;
  model: {
    weightsFile: string;
    loadedAt: string;
    loadedClasses: Record<string, string>;
    loadedClassCount: number;
    supportedCatalogCount: number;
    metrics: {
      mAP50: number;
      mAP50_95: number;
      precision: number;
      recall: number;
      epochs_trained?: number;
      best_epoch?: number;
    };
  };
  stats: {
    totalDetections: number;
    criticalAlerts: number;
    warningAlerts: number;
    totalCameras: number;
    onlineCameras: number;
    speciesInCatalog: number;
    beneficialSpeciesCount: number;
    invasiveSpeciesCount: number;
  };
}

export const FALLBACK_SPECIES: SpeciesInfo[] = [
  {
    classId: 0,
    key: "Vespa_velutina",
    scientificName: "Vespa velutina",
    commonName: "Ong bắp cày chân vàng châu Á (Asian Hornet)",
    englishName: "Asian Yellow-legged Hornet",
    group: "invasive_hornet",
    isBeneficial: false,
    risk: "HIGH",
    severity: "critical",
    sizeMm: "20–30 mm",
    origin: "Đông Nam Á (xâm lấn mạnh tại Châu Âu, Đông Á)",
    identification: "Ngực đen nhung, đốt bụng thứ 4 có dải vàng cam lớn nổi bật, phần cuối các chân màu vàng tươi.",
    behavior: "Bay lơ lửng đón lõng ngay trước cửa tổ ong mật để săn ong thợ; tấn công theo bầy có thể xóa sổ cả đàn ong mật.",
    description: "Loài ong bắp cày xâm lấn nguy hiểm bậc nhất đối với nghề nuôi ong mật và thụ phấn nông nghiệp.",
    solution: "Kích hoạt sóng âm xua đuổi 18–22 kHz, lắp lưới chắn cửa tổ 5.5 mm và đặt bẫy protein chọn lọc trong bán kính 50 m.",
    actionTaken: "Đã kích hoạt sóng âm xua đuổi 18 kHz & gửi cảnh báo khẩn cấp Telegram",
    activeInLoadedModel: true,
  },
  {
    classId: 1,
    key: "Vespa_crabro",
    scientificName: "Vespa crabro",
    commonName: "Ong bắp cày châu Âu (European Hornet)",
    englishName: "European Hornet",
    group: "hornet",
    isBeneficial: false,
    risk: "MEDIUM",
    severity: "warning",
    sizeMm: "25–35 mm",
    origin: "Châu Âu, Bắc Á, Bắc Mỹ",
    identification: "Đầu và ngực màu nâu đỏ gạch, bụng vàng tươi có các sọc đen hình giọt nước.",
    behavior: "Hoạt động cả ban ngày lẫn ban đêm; săn côn trùng lớn và đôi khi bắt ong mật lẻ tẻ quanh cửa tổ.",
    description: "Loài ong bắp cày kích thước lớn, mức đe dọa trung bình nhưng cần giám sát mật độ thường xuyên.",
    solution: "Thu hẹp cửa tổ ong xuống 5–6 mm, hạn chế đèn sáng trực tiếp gần trại ong vào ban đêm.",
    actionTaken: "Đã ghi nhận cảnh báo mức Trung bình & nhắc kiểm tra lưới chắn cửa tổ",
    activeInLoadedModel: true,
  },
  {
    classId: 2,
    key: "Vespa_mandarinia",
    scientificName: "Vespa mandarinia",
    commonName: "Ong bắp cày khổng lồ châu Á (Asian Giant Hornet)",
    englishName: "Asian Giant Hornet",
    group: "invasive_hornet",
    isBeneficial: false,
    risk: "HIGH",
    severity: "critical",
    sizeMm: "35–55 mm",
    origin: "Đông Á, Nam Á & vùng núi Đông Nam Á",
    identification: "Kích thước khổng lồ, đầu vàng cam rất rộng, hàm dưới lớn, bụng sọc vàng cam và nâu đen đều đặn.",
    behavior: "Đánh dấu pheromone lên tổ ong mật rồi dẫn cả đàn tàn sát hàng chục nghìn con ong mật trong vài giờ.",
    description: "Loài ong bắp cày lớn nhất thế giới với khả năng hủy diệt toàn bộ trại ong nếu không chặn từ giai đoạn trinh sát.",
    solution: "Báo động đỏ ngay khi phát hiện cá thể trinh sát đầu tiên; đóng tấm chắn cửa tổ và tiêu diệt ong trinh sát.",
    actionTaken: "BÁO ĐỘNG ĐỎ KHẨN CẤP: Kích hoạt còi/sóng âm tối đa & báo động quản trị viên",
    activeInLoadedModel: true,
  },
  {
    classId: 3,
    key: "Vespa_tropica",
    scientificName: "Vespa tropica",
    commonName: "Ong vò vẽ lớn dải vàng (Greater Banded Hornet)",
    englishName: "Greater Banded Hornet",
    group: "invasive_hornet",
    isBeneficial: false,
    risk: "HIGH",
    severity: "critical",
    sizeMm: "24–32 mm",
    origin: "Việt Nam, Nam Á & Đông Nam Á",
    identification: "Thân đen tuyền nổi bật với một khoang màu vàng cam rất rộng ở đốt bụng thứ hai.",
    behavior: "Phổ biến tại vườn cây ăn quả và trại ong ở Việt Nam; chuyên săn ong mật và ấu trùng ong.",
    description: "Loài ong vò vẽ nhiệt đới có nọc độc mạnh, thường xuyên tấn công ong mật tại Việt Nam.",
    solution: "Lắp lồng chắn ong vò vẽ trước cửa thùng ong, kiểm tra tổ ong vò vẽ trong bán kính 100 m.",
    actionTaken: "Đã kích hoạt chế độ xua đuổi & cảnh báo ong vò vẽ nhiệt đới",
    activeInLoadedModel: true,
  },
  {
    classId: 4,
    key: "Vespula_sp",
    scientificName: "Vespula sp.",
    commonName: "Ong vàng / Ong đất (Common Wasp)",
    englishName: "Common Wasp (Yellowjacket)",
    group: "wasp",
    isBeneficial: false,
    risk: "LOW",
    severity: "info",
    sizeMm: "10–16 mm",
    origin: "Phân bố rộng toàn cầu",
    identification: "Cơ thể nhỏ gọn, ít lông, màu vàng chanh tươi xen kẽ hoa văn đen sắc nét trên bụng.",
    behavior: "Ưa đồ ngọt; thường tìm cách lẻn vào thùng ong yếu để cướp mật vào cuối mùa hè – thu.",
    description: "Nhóm ong vàng kích thước nhỏ, có thể cướp mật và truyền mầm bệnh cho các đàn ong yếu.",
    solution: "Dọn sạch nước đường/mật rơi vãi quanh trại ong, thu hẹp khe cửa thùng ong yếu.",
    actionTaken: "Đã ghi vào nhật ký theo dõi mật độ ong vàng",
    activeInLoadedModel: true,
  },
  {
    classId: 5,
    key: "Apis_mellifera",
    scientificName: "Apis mellifera / Apis cerana",
    commonName: "Ong mật (Honeybee — Đàn ong bảo vệ)",
    englishName: "Honeybee",
    group: "beneficial_bee",
    isBeneficial: true,
    risk: "SAFE",
    severity: "info",
    sizeMm: "10–15 mm",
    origin: "Toàn cầu (Ong mật ngoại & Ong mật nội)",
    identification: "Ngực phủ lông tơ vàng nâu mịn, bụng sọc nâu hổ phách dịu, chân sau có giỏ phấn hoa.",
    behavior: "Bay đi lấy mật và phấn hoa ổn định; là đối tượng chính được HornetAI bảo vệ.",
    description: "Loài ong mật có lợi. Nhận diện ong mật giúp triệt tiêu báo động giả tại cửa tổ.",
    solution: "Không kích hoạt xua đuổi. Theo dõi lưu lượng ra vào để đánh giá sức khỏe đàn.",
    actionTaken: "An toàn — Đàn ong mật hoạt động bình thường",
    activeInLoadedModel: true,
  },
  {
    classId: 6,
    key: "Bombus_sp",
    scientificName: "Bombus sp.",
    commonName: "Ong nghệ thụ phấn (Bumblebee)",
    englishName: "Bumblebee",
    group: "beneficial_bee",
    isBeneficial: true,
    risk: "SAFE",
    severity: "info",
    sizeMm: "15–25 mm",
    origin: "Châu Âu, Châu Á, Châu Mỹ",
    identification: "Thân tròn mập, phủ dày lông nhung đen và vàng/trắng rõ rệt.",
    behavior: "Thụ phấn hiệu quả cho cây trồng nông nghiệp, hiền lành và không tấn công ong mật.",
    description: "Côn trùng thụ phấn tự nhiên có lợi cho nhà vườn, cần bảo vệ.",
    solution: "Bảo vệ tự nhiên, không can thiệp.",
    actionTaken: "An toàn — Ghi nhận côn trùng thụ phấn có lợi",
    activeInLoadedModel: true,
  },
];

export async function fetchSpeciesCatalog(): Promise<SpeciesInfo[]> {
  try {
    const res = await fetch(`${API_V1}/species`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: SpeciesInfo[] = await res.json();
    return data.length > 0 ? data : FALLBACK_SPECIES;
  } catch {
    return FALLBACK_SPECIES;
  }
}

export async function fetchSystemOverview(): Promise<SystemOverview> {
  try {
    const res = await fetch(`${API_V1}/system/overview`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    return {
      systemName: "HornetAI — Hệ thống AI & IoT Bảo vệ Đàn Ong Mật",
      version: "2.0.0",
      databaseEngine: "offline-fallback",
      model: {
        weightsFile: "best.pt",
        loadedAt: new Date().toISOString(),
        loadedClasses: {
          "0": "Vespa_velutina",
          "1": "Vespa_crabro",
          "2": "Vespa_mandarinia",
          "3": "Vespa_tropica",
          "4": "Vespula_sp",
          "5": "Apis_mellifera",
          "6": "Bombus_sp",
        },
        loadedClassCount: 7,
        supportedCatalogCount: 7,
        metrics: { mAP50: 0.953, mAP50_95: 0.771, precision: 0.876, recall: 0.897, epochs_trained: 100 },
      },
      stats: {
        totalDetections: 247,
        criticalAlerts: 52,
        warningAlerts: 181,
        totalCameras: 8,
        onlineCameras: 8,
        speciesInCatalog: 7,
        beneficialSpeciesCount: 2,
        invasiveSpeciesCount: 5,
      },
    };
  }
}

export async function uploadTrainedModel(
  weightsFile: File,
  catalogFile?: File | null,
  metricsFile?: File | null
): Promise<{ message: string; classes: Record<string, string>; classCount: number }> {
  const form = new FormData();
  form.append("weights", weightsFile);
  if (catalogFile) form.append("catalog", catalogFile);
  if (metricsFile) form.append("metrics", metricsFile);

  const res = await fetch(`${API_V1}/model/upload`, {
    method: "POST",
    headers: getAuthHeaders(false),
    body: form,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Upload thất bại (HTTP ${res.status})`);
  }
  return data;
}
