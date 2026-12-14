import { originTokenFrom } from "@/utils/scanTargets";

/** Mã hóa đơn bán hàng (BR-SALE-08), theo cùng định dạng tra cứu của bản web. */
export function traceLookupTarget(value: string) {
  const code = value.replace(/\s+/g, "").toUpperCase();
  if (/^HD\d{1,12}$/.test(code)) return { kind: "invoice", code } as const;
  const token = originTokenFrom(value);
  return token ? { kind: "origin", token } as const : null;
}

/** Link mở app truyền trực tiếp mã QR trong `origin`. */
export function launchTracePath(search: string): string | null {
  const params = new URLSearchParams(search);
  const value = params.get("origin")?.trim();
  if (!value || originTokenFrom(value) !== value) return null;
  // ZaUI dùng `env` để xác định đường gốc trong môi trường thử nghiệm.
  params.set("origin", value);
  return `/trace?${params}`;
}
