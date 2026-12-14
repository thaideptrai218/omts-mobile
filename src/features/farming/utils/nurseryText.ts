import type { NurseryBatch, NurseryBatchItem, NurseryCompletion, NurseryDraft, NurseryFilter } from "@/features/farming/models/Nursery";
import type { Label } from "@/models/UI";
import { date, num, parseNumber } from "@/utils/format";

/** Trạng thái đợt ươm (Status catalog của backend). */
export const NURSERY_STATUS = { nursing: 4001, completed: 4002, cancelled: 4003, closed: 4004 } as const;

/** Giới hạn của backend: số ảnh mỗi bước, ghi chú, lý do. */
export const NURSERY_LIMITS = { photos: 3, note: 1000, reason: 1000 } as const;

export const NURSERY_FILTERS: [NurseryFilter, string][] = [
  ["all", "Tất cả"], ["nursing", "Đang ươm"], ["completed", "Chờ thả"], ["closed", "Đã đóng"], ["cancelled", "Đã hủy"],
];

/** Nhãn trạng thái như bản web: ươm xong còn giống là "Chờ thả"; đóng mà không mất mảnh nào là tự đóng khi thả hết. */
export function nurseryStatus(batch: Pick<NurseryBatchItem, "statusId" | "statusLabel" | "closeLossPieces">): Label {
  switch (batch.statusId) {
    case NURSERY_STATUS.nursing: return { text: "Đang ươm", tone: "warning" };
    case NURSERY_STATUS.completed: return { text: "Chờ thả", tone: "success" };
    case NURSERY_STATUS.cancelled: return { text: "Đã hủy", tone: "danger" };
    case NURSERY_STATUS.closed: return { text: batch.closeLossPieces === 0 ? "Đã thả hết" : "Đã đóng", tone: "neutral" };
    default: return { text: batch.statusLabel, tone: "neutral" };
  }
}

export const pieces = (value: number | null | undefined) => num(value, "mảnh");

/** "PN000123-1 · 12.000 mảnh · từ 01/12/2026 · 9 ngày". */
export const nurseryMeta = (b: NurseryBatchItem) =>
  [b.productName ?? b.itemName, `lô ${b.seedLotCode}`, pieces(b.quantityIn), `từ ${date(b.startDate)}`, `${b.daysNursing} ngày`, b.remaining !== null && b.statusId === NURSERY_STATUS.completed ? `còn ${pieces(b.remaining)}` : null]
    .filter(Boolean).join(" · ");

/** Số gõ vào, tối đa 2 chữ số thập phân như máy chủ nhận; null khi không đọc được. */
function typedPieces(text: string): number | null {
  const value = parseNumber(text);
  return value !== null && Math.abs(value * 100 - Math.round(value * 100)) < 1e-6 ? value : null;
}

const photoError = (count: number) => (count < 1 ? "Chụp ít nhất một ảnh hiện trường." : count > NURSERY_LIMITS.photos ? `Tối đa ${NURSERY_LIMITS.photos} ảnh.` : "");

/**
 * Lỗi của phiếu bắt đầu ươm hoặc phiếu sửa trước khi gửi; chuỗi rỗng là hợp lệ. `most`: số nhiều nhất lấy được từ lô giống (tồn kho, cộng phần đợt đang giữ khi sửa),
 * null khi chưa biết; `needLot`: phải chọn lô giống (kế hoạch không ghi sẵn).
 */
export function nurseryDraftError(draft: NurseryDraft, opts: { most: number | null; needLot: boolean; today: string }): string {
  if (opts.needLot && !draft.seedLotId) return "Chọn lô giống đem ươm.";
  const quantity = typedPieces(draft.quantity);
  if (quantity === null || quantity <= 0) return "Số mảnh vào ươm phải lớn hơn 0, tối đa 2 chữ số sau dấu phẩy.";
  if (opts.most !== null && quantity > opts.most) return `Lô giống chỉ đủ tối đa ${num(opts.most)}. Giảm số mảnh hoặc sửa lại kế hoạch.`;
  if (!draft.startDate) return "Chọn ngày bắt đầu ươm.";
  if (draft.startDate > opts.today) return "Ngày bắt đầu ươm không được sau hôm nay.";
  if (draft.note.trim().length > NURSERY_LIMITS.note) return `Ghi chú tối đa ${NURSERY_LIMITS.note} ký tự.`;
  return photoError(draft.keepPhotos.length + draft.photos.length);
}

/** Lỗi của số sống sót; chuỗi rỗng là hợp lệ. Không thấp hơn số đã thả, không cao hơn số đã vào ươm. */
export function survivorsError(batch: Pick<NurseryBatch, "quantityIn" | "seeded">, text: string): string {
  const value = typedPieces(text);
  if (value === null || value < 0 || value > batch.quantityIn) return `Số sống sót (ước tính): nhập từ 0 đến ${pieces(batch.quantityIn)}.`;
  if (value < (batch.seeded ?? 0)) return `Số sống sót không được thấp hơn ${pieces(batch.seeded)} đã thả.`;
  return "";
}

/** Lỗi của phiếu hoàn tất ươm; chuỗi rỗng là hợp lệ. */
export function completionError(batch: Pick<NurseryBatch, "quantityIn" | "seeded" | "startDate">, draft: NurseryCompletion, today: string): string {
  const survivors = survivorsError(batch, draft.survivors);
  if (survivors) return survivors;
  if (!draft.completedOn || draft.completedOn < batch.startDate || draft.completedOn > today) return "Ngày hoàn tất: chọn từ ngày bắt đầu ươm đến hôm nay.";
  return photoError(draft.photos.length);
}

/** "1.500 mảnh (12,5%)": số hao hụt ước tính. */
export const lossText = (lossPieces: number | null, lossPercent: number | null) =>
  lossPieces === null ? null : `${pieces(lossPieces)}${lossPercent === null ? "" : ` (${num(lossPercent)}%)`}`;
