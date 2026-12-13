export const API_BASE =
  typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_BASE
    ? process.env.NEXT_PUBLIC_API_BASE
    : "http://localhost:5000";

export const API_V1 = `${API_BASE}/api/v1`;

export function getStoredToken(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("hornet-token") || "";
}

export function getAuthHeaders(includeJsonContentType = true): HeadersInit {
  const token = getStoredToken();
  const headers: Record<string, string> = {};
  if (includeJsonContentType) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

export function resolveMediaUrl(path?: string | null): string {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("data:")) {
    return path;
  }
  return `${API_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
}
