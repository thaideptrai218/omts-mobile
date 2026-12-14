import type { QueryValue } from "@/models/Http";

/** Chuỗi truy vấn "?a=1&b=2" từ các giá trị có thật; mảng thành nhiều tham số cùng tên. Rỗng khi không có gì để gửi. */
export function queryString(params: Record<string, QueryValue>): string {
  const parts = Object.entries(params).flatMap(([key, value]) => {
    const values = Array.isArray(value) ? value : [value];
    return values
      .filter((v) => v !== undefined && v !== null && v !== "")
      .map((v) => `${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  });
  return parts.length ? `?${parts.join("&")}` : "";
}
