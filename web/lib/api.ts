const RAW = process.env.NEXT_PUBLIC_API_BASE_URL;
const BASE = (RAW === undefined ? "http://localhost:8787" : RAW).replace(/\/+$/, "");

export function apiUrl(path: string) {
  return `${BASE}${path.startsWith("/") ? path : `/${path}`}`;
}
