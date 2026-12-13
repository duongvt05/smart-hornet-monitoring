import { Camera } from "@/lib/types";
import { API_BASE, API_V1, getAuthHeaders } from "@/lib/api-config";

export const getCamerasClient = async (): Promise<Camera[]> => {
  try {
    const response = await fetch(`${API_V1}/cameras`, {
      headers: getAuthHeaders(),
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) {
      throw new Error(`Error fetching cameras: ${response.status}`);
    }
    const data = await response.json();

    return data.map((camera: any) => {
      const streamUrl = camera.stream_url
        ? camera.stream_url.startsWith("http")
          ? camera.stream_url
          : `${API_BASE}${camera.stream_url}`
        : `${API_BASE}/stream/${camera.id}`;

      return {
        id: camera.id,
        name: camera.name,
        location: camera.location || "Khu vực trại ong",
        status: camera.status === "offline" ? "offline" : "online",
        streamUrl,
        thumbnailUrl: `${API_BASE}/api/v1/stream/snapshot/${camera.id}`,
        aiFeatures: Array.isArray(camera.filters)
          ? camera.filters.map((f: any) => f.filter_name || String(f))
          : [],
        model: camera.model || "HornetCam AI Node",
        lastSeen: new Date().toISOString(),
      };
    });
  } catch (error) {
    console.error("Error fetching cameras:", error);
    return [];
  }
};

export const getCameras = getCamerasClient;

export const getActiveStreamUrls = async (): Promise<Record<string, string>> => {
  const cams = await getCamerasClient();
  const map: Record<string, string> = {};
  for (const c of cams) {
    map[c.id] = c.streamUrl;
  }
  return map;
};

export const mockCameras: Camera[] = [];
