import type { ProvenancePage } from "@/features/traceability/models/PublicOrigin";
import type { InvoiceTraceLookup } from "@/features/traceability/models/TraceLookup";
import { api } from "@/services/httpClient";

/**
 * Trang truy xuất công khai của một mã QR hóa đơn (SCR-ORIGIN-01): không cần đăng nhập, không gửi token. Cùng dữ liệu trang web đang hiện:
 * hợp tác xã, hóa đơn, các lô với hành trình, vị trí, ảnh, và giới thiệu sản phẩm. Link ảnh chỉ dùng được 10 phút, mở lại trang là có link mới.
 */
export const publicOrigin = (token: string) =>
  api<ProvenancePage>(`/api/public/provenance/${encodeURIComponent(token)}?lang=vi`, { auth: false });

export const lookupInvoiceOrigin = (code: string) =>
  api<InvoiceTraceLookup>(`/api/public/trace-lookup/${encodeURIComponent(code)}`, { auth: false });
