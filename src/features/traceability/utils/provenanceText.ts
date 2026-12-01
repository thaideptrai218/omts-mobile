import type { ProvenanceCertification, ProvenanceLot, ProvenanceMapPoint, ProvenancePage, ProvenanceProduct } from "@/features/traceability/models/PublicOrigin";
import type { Label } from "@/models/UI";

import { num } from "@/utils/format";

/** Số ngày giữa hai ngày ISO (chỉ ngày), như "số ngày nuôi" của máy chủ. */
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Mốc trên hành trình tính từ lần thả giống đầu tiên: "Ngày đầu", "Sau 98 ngày"; null khi lô không có đợt thả giống. */
export function dayBadge(date: string, firstSeeding: string | null): string | null {
  if (!firstSeeding) return null;
  const day = daysBetween(firstSeeding, date);
  return day <= 0 ? "Ngày đầu" : `Sau ${num(day)} ngày`;
}

/** Ngày thả giống sớm nhất của lô, mốc đầu của hành trình. */
export const firstSeeding = (lot: ProvenanceLot) => lot.origin?.seedings.map((s) => s.seedingDate).sort()[0] ?? null;

/** Tên sản phẩm của các lô đang công bố, không trùng: tiêu đề của trang. */
export const publishedProducts = (page: ProvenancePage) =>
  [...new Set(page.lots.filter((l) => l.originState === "Published").flatMap((l) => l.products))];

/** Cỡ vỏ của sản phẩm: "8 đến 10 cm", "8 cm"; null khi danh mục chưa ghi. */
export function shellSize(p: ProvenanceProduct): string | null {
  if (p.sizeMinCm === null) return null;
  return p.sizeMaxCm === null ? `${num(p.sizeMinCm)} cm` : `${num(p.sizeMinCm)} đến ${num(p.sizeMaxCm)} cm`;
}

/** Nhãn của chứng nhận: luôn có chữ, không chỉ dựa vào màu. */
export const certificationState = (c: ProvenanceCertification): Label =>
  c.state === "ExpiringSoon" ? { text: "Sắp hết hạn", tone: "warning" } : { text: "Còn hiệu lực", tone: "success" };

/** Vị trí trên bản đồ dạng chữ, đủ để dán vào ứng dụng bản đồ: Mini App không được mở trang ngoài (CLAUDE.md mục 4). */
export const mapText = (m: ProvenanceMapPoint) => `${m.latitude.toFixed(5)}, ${m.longitude.toFixed(5)}`;

export const mapLabel = (m: ProvenanceMapPoint) => (m.source === "Raft" ? "Vị trí bè" : "Vị trí vùng nuôi (bè chưa có vị trí riêng)");
