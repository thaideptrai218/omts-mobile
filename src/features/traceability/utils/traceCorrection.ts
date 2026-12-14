import type { CultivationLogDraft, CultivationLogView, LogType } from "@/features/farming/models/CultivationLog";
import type { HarvestLot, LotCorrection } from "@/features/farming/models/HarvestLot";
import type { CorrectionChange, SeedingCorrectionDraft, TraceCorrectionPreview, TraceSeedingItem } from "@/features/traceability/models/TraceCorrection";
import { logTypeText } from "@/features/farming/utils/cultivationLogText";
import { canEditEstimate } from "@/features/farming/utils/harvestLotText";
import { date, dateTime, num, parseNumber } from "@/utils/format";

export const CORRECTION_REASON_LIMIT = 1000;

const FIELD: Record<string, string> = {
  seedingDate: "Ngày thả giống", seedLot: "Lô giống", lanes: "Luống", quantity: "Số lượng", finishedLanes: "Luống đã thu hết", cageCount: "Số lồng",
  kgPerCage: "Kg mỗi lồng", estimatedKg: "Kg ước tính", photos: "Ảnh",
};

/** Giá trị của bản ghi viết thành chữ: ngày kiểu Việt, danh sách luống, số ảnh. */
export function correctionValueText(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "Không có";
  if (Array.isArray(value)) return field === "photos" ? num(value.length, "ảnh") : value.length ? value.join(", ") : "Không có";
  if (typeof value === "number") return num(value);
  if (typeof value === "string") return /^\d{4}-\d{2}-\d{2}$/.test(value) ? date(value) : /^\d{4}-\d{2}-\d{2}T/.test(value) ? dateTime(value) : value;
  return String(value);
}

/** Các giá trị máy chủ báo là đổi. */
export const previewChanges = (preview: TraceCorrectionPreview): CorrectionChange[] => preview.changedFields.map((field) => ({
  label: FIELD[field] ?? field, before: correctionValueText(field, preview.before[field]), after: correctionValueText(field, preview.after?.[field]),
}));

/** Nhật ký nuôi: máy chủ không xem trước được (ảnh mới chỉ gửi khi lưu) nên tự so với bản đang có. */
export function logChanges(log: CultivationLogView, draft: CultivationLogDraft): CorrectionChange[] {
  const photos = draft.keepPhotos.length + draft.newPhotos.length;
  const photosChanged = draft.newPhotos.length > 0 || draft.keepPhotos.length !== log.photos.length;
  const rows: (CorrectionChange | null)[] = [
    draft.visitDate !== log.visitDate ? { label: "Ngày đi bè", before: date(log.visitDate), after: date(draft.visitDate) } : null,
    draft.logType !== log.logType ? { label: "Loại việc", before: typeText(log.logType), after: typeText(draft.logType) } : null,
    draft.notes.trim() !== (log.notes ?? "").trim() ? { label: "Ghi chú", before: log.notes?.trim() || "Không có", after: draft.notes.trim() || "Không có" } : null,
    photosChanged ? { label: "Ảnh", before: num(log.photos.length, "ảnh"), after: `${num(photos, "ảnh")}${draft.newPhotos.length ? ` (${draft.newPhotos.length} ảnh mới)` : ""}` } : null,
  ];
  return rows.filter((row): row is CorrectionChange => row !== null);
}

const typeText = (type: LogType) => logTypeText(type);

/** Ảnh mới của lô không có trong phần máy chủ xem trước: thêm một dòng để người sửa thấy. */
export const lotPhotoChanges = (draft: LotCorrection): CorrectionChange[] =>
  draft.photos.length ? [{ label: "Ảnh thêm mới", before: "Không có", after: num(draft.photos.length, "ảnh") }] : [];

export const seedingCorrectionDraft = (item: TraceSeedingItem): SeedingCorrectionDraft => ({
  seedingDate: item.seedingDate, seedLotId: item.seedLot.id, lanes: [...item.laneNumbers], quantity: num(item.quantity), reason: "",
});

export function reasonError(reason: string): string {
  return reason.trim() ? "" : "Nhập lý do sửa.";
}

export function seedingCorrectionError(draft: SeedingCorrectionDraft): string {
  const quantity = parseNumber(draft.quantity);
  if (!draft.seedingDate) return "Chọn ngày thả giống.";
  if (!draft.seedLotId) return "Chọn lô giống.";
  if (!draft.lanes.length) return "Chọn ít nhất một luống.";
  if (quantity === null || quantity <= 0) return "Số lượng phải lớn hơn 0.";
  return reasonError(draft.reason);
}

export const seedingCorrectionBody = (draft: SeedingCorrectionDraft) => ({
  seedingDate: draft.seedingDate, seedLotId: draft.seedLotId, laneNumbers: draft.lanes, quantity: parseNumber(draft.quantity), reason: draft.reason.trim(),
});

/** Số lồng không đổi được nên gửi lại nguyên; số kg chỉ gửi khi lô chưa cân và chưa chia theo sản phẩm, không gửi thì máy chủ giữ nguyên. */
export const lotCorrectionBody = (lot: HarvestLot, draft: LotCorrection, reason: string) => ({
  laneNumbers: draft.lanes,
  finishedLaneNumbers: draft.finished.filter((n) => draft.lanes.includes(n)),
  cageCount: lot.cageCount,
  estimatedKg: canEditEstimate(lot) ? parseNumber(draft.estimatedKg) : null,
  keepPhotoKeys: draft.keepPhotos,
  reason: reason.trim(),
});
