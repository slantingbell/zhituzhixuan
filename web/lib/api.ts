const RAW = process.env.NEXT_PUBLIC_API_BASE_URL;

// 同源部署时把该变量设为 same-origin，请求走相对路径，由 Nginx 反代到后端。
const SAME_ORIGIN = RAW === "same-origin";
const BASE = (RAW === undefined || SAME_ORIGIN ? "http://localhost:8787" : RAW).replace(/\/+$/, "");

export function apiUrl(path: string) {
  const p = path.startsWith("/") ? path : `/${path}`;
  return SAME_ORIGIN ? p : `${BASE}${p}`;
}
