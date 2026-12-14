import type {
  ProvenanceCertification, ProvenanceLot, ProvenanceMapPoint, ProvenanceOrigin, ProvenancePage, ProvenanceProduct, ProvenanceSeeding,
} from "@/features/traceability/models/PublicOrigin";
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

/** Các nơi cấp giống của lô, có mã số doanh nghiệp khi máy chủ cung cấp. */
export function originPlaces(seedings: readonly ProvenanceSeeding[]): string {
  const places = new Set<string>();
  for (const { supplierName, supplierTaxCode } of seedings) {
    const name = supplierName?.trim();
    if (!name) continue;
    const taxCode = supplierTaxCode?.trim();
    places.add(taxCode ? `${name} (Mã số doanh nghiệp: ${taxCode})` : name);
  }
  return places.size > 0 ? [...places].join("; ") : "Chưa có thông tin";
}

/** Mỗi lô giống hiện một lần, theo thứ tự gặp trong các đợt thả. */
export function seedSources(seedings: readonly ProvenanceSeeding[]): ProvenanceSeeding[] {
  const keys = new Set<string>();
  return seedings.filter(({ seedLotCode, supplierName, seedItemName }) => {
    const key = JSON.stringify([seedLotCode ?? null, supplierName, seedItemName]);
    if (keys.has(key)) return false;
    keys.add(key);
    return true;
  });
}

const careLabels = new Map([
  ["FEEDING", "Cho ăn"],
  ["CLEANING", "Vệ sinh bè, lồng"],
  ["INSPECTION", "Kiểm tra bè"],
  ["DISEASE", "Phòng, trị bệnh"],
  ["REPAIR", "Sửa chữa bè"],
]);

/** Nhãn chăm sóc dành cho trang công khai. */
export const careLabel = (type: string) => careLabels.get(type) ?? "Chăm sóc";

const waterNumber = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

/** Số đo nước có tối đa một chữ số thập phân. */
export const formatWaterReading = (value: number): string => waterNumber.format(value);

/** Khoảng giá trị đo nước theo định dạng số Việt Nam. */
export function valueRange(values: readonly number[]): string {
  if (values.length === 0) return "";
  const min = formatWaterReading(Math.min(...values));
  const max = formatWaterReading(Math.max(...values));
  return min === max ? min : `${min} – ${max}`;
}

/** Ảnh thả giống được ghi nhận đúng ngày của đợt thả. */
export function seedingPhotosOn(origin: ProvenanceOrigin, date: string): string[] {
  return origin.farm?.seedings.filter((entry) => entry.date === date).flatMap((entry) => entry.photoUrls) ?? [];
}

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

export const mapLabel = (m: ProvenanceMapPoint) => (m.source === "Raft" ? "Vị trí bè" : "Vị trí vùng nuôi (bè chưa có vị trí riêng)");
