import type { RaftHarvestLane } from "@/features/farming/models/HarvestPlan";
import type { HarvestLot, HarvestLotItem, LaneFinishRefusal, LotCloseDraft, LotCloseReason, LotCorrection, LotFilter, LotMovement, LotMovementKind } from "@/features/farming/models/HarvestLot";
import { isApiError } from "@/services/errors";
import { date, num, parseNumber } from "@/utils/format";

/** Trạng thái lô thu hoạch (danh mục Status của máy chủ): chờ cân thì chưa bán được, đang mở và mở lại thì bán được. */
export const LOT_STATUS = { open: 2901, reopened: 2902, closed: 2903, awaitingWeighing: 2904 } as const;

/** Giới hạn của máy chủ: ảnh của một lô, độ dài lý do. */
export const LOT_LIMITS = { photos: 3, reason: 1000 } as const;

export const LOT_FILTERS: [LotFilter, string][] = [
  ["all", "Tất cả"], ["waiting", "Chờ cân"], ["open", "Đang bán"], ["reopened", "Mở lại"], ["closed", "Đã đóng"],
];

const CLOSE_REASON: Record<LotCloseReason, string> = { SoldWholeLot: "Bán hết lô", Unsold: "Không bán hết", Spoiled: "Hư hỏng", TimeLimitReached: "Hết hạn bán" };

export const closeReasonText = (reason: LotCloseReason | null) => (reason ? CLOSE_REASON[reason] ?? null : null);

const MOVEMENT: Record<LotMovementKind, string> = {
  Harvest: "Thu hoạch", Sale: "Bán", Disposal: "Xuất hủy", Return: "Khách trả hàng", Reversal: "Đảo bút toán", LotClose: "Đóng lô",
};

export const movementText = (kind: LotMovementKind) => MOVEMENT[kind] ?? "Khác";

/** "+120 kg" khi hàng vào, "-30 kg" khi hàng ra. */
export const movementKg = (m: Pick<LotMovement, "quantityKg">) => `${m.quantityKg > 0 ? "+" : ""}${num(m.quantityKg, "kg")}`;

/** Lô còn bán được. */
export const isLotForSale = (statusId: number) => statusId === LOT_STATUS.open || statusId === LOT_STATUS.reopened;

/** Dòng phụ của một lô trong danh sách. */
export function lotMeta(lot: HarvestLotItem): string {
  return [
    `Thu ${date(lot.harvestDate)}`,
    num(lot.cageCount, "lồng"),
    lot.products.map((p) => p.name).join(", ") || null,
    lot.harvestPlan?.code ?? null,
  ].filter(Boolean).join(" · ");
}

/** Số kg hiện bên phải: lô chờ cân chỉ có ước tính, lô đang bán là còn lại, lô đóng là đã bán. */
export function lotValue(lot: HarvestLotItem): string {
  if (lot.statusId === LOT_STATUS.awaitingWeighing) return `khoảng ${num(lot.estimatedKg, "kg")}`;
  if (lot.statusId === LOT_STATUS.closed) return `bán ${num(lot.figures.soldKg, "kg")}`;
  return `còn ${num(lot.figures.remainingKg, "kg")}`;
}

/** "Đóng 20/11/2026 · Không bán hết · còn 12 kg". */
export function closedText(lot: HarvestLot): string {
  return [lot.closeDate ? date(lot.closeDate) : null, closeReasonText(lot.closeReason), lot.leftoverKg ? `còn ${num(lot.leftoverKg, "kg")}` : null].filter(Boolean).join(" · ");
}

/** Giống đã thả của lô, mỗi lô giống một lần. */
export function seedLotText(lot: HarvestLot): string {
  const codes = (lot.references?.seedLots ?? []).map((s) => s.seedLotCode || s.receiptCode);
  return [...new Set(codes)].join(", ");
}

/** Đơn của kế hoạch thu còn lập hóa đơn được: đơn đã xong hay đã hủy thì bỏ, đơn không rõ trạng thái vẫn cho chọn. */
export function invoiceableOrders(lot: HarvestLot, open: readonly number[]) {
  return (lot.references?.salesOrders ?? []).filter((order) => order.statusId == null || open.includes(order.statusId));
}

const twoDecimals = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

/** Lỗi của phiếu đóng lô; chuỗi rỗng là hợp lệ. */
export function closeError(draft: LotCloseDraft): string {
  const kg = parseNumber(draft.leftover);
  if (kg === null || kg < 0 || !twoDecimals(kg)) return "Nhập số kg còn lại, từ 0 trở lên và tối đa 2 số sau dấu phẩy.";
  return "";
}

/** Luống chọn được khi sửa lô: luống lô đang có và các luống của bè còn thu được. */
export function correctionLanes(lot: Pick<HarvestLot, "laneNumbers">, lanes: readonly RaftHarvestLane[]): number[] {
  return [...new Set([...lot.laneNumbers, ...lanes.filter((l) => l.canHarvest).map((l) => l.laneNumber)])].sort((a, b) => a - b);
}

export const lotCorrection = (lot: HarvestLot): LotCorrection => ({
  lanes: lot.laneNumbers, finished: lot.finishedLaneNumbers, keepPhotos: lot.photos.map((p) => p.key), photos: [], estimatedKg: num(lot.estimatedKg),
});

const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((n) => b.includes(n));

/** Lô chưa cân và chưa có dòng sản phẩm thì còn sửa được kg ước tính. */
export const canEditEstimate = (lot: HarvestLot) => lot.weighedKg === null && lot.productLines.length === 0;

export function correctionError(lot: HarvestLot, draft: LotCorrection): string {
  if (!draft.lanes.length) return "Chọn ít nhất một luống của lô.";
  const kg = parseNumber(draft.estimatedKg);
  if (canEditEstimate(lot) && draft.estimatedKg.trim() && (kg === null || kg <= 0)) return "Số kg ước tính phải lớn hơn 0.";
  if (draft.keepPhotos.length + draft.photos.length > LOT_LIMITS.photos) return `Tối đa ${LOT_LIMITS.photos} ảnh.`;
  const unchanged = same(draft.lanes, lot.laneNumbers) && same(draft.finished, lot.finishedLaneNumbers) && !draft.photos.length
    && draft.keepPhotos.length === lot.photos.length && draft.estimatedKg === num(lot.estimatedKg);
  return unchanged ? "Chưa có thay đổi nào để lưu." : "";
}

/** Luống hoàn tất được ngay: đang thu, máy chủ cho phép, không hỏng và không ngừng dùng. */
export const lanesToFinish = (lanes: readonly RaftHarvestLane[]) =>
  lanes.filter((l) => l.state === "BeingHarvested" && l.canFinish && !l.isDamaged && !l.isOutOfService).map((l) => l.laneNumber);

/** Các luống máy chủ từ chối hoàn tất (409 kèm `lanes`); null khi là lỗi khác. */
export function finishRefusals(error: unknown): LaneFinishRefusal[] | null {
  return isApiError(error) && Array.isArray(error.details.lanes) ? (error.details.lanes as LaneFinishRefusal[]) : null;
}

/** "Luống 3 chưa có lô thu hoạch nào ghi nhận." */
export function refusalText(refusals: readonly LaneFinishRefusal[]): string {
  const of = (code: string) => refusals.filter((r) => r.reasonCode === code).map((r) => r.laneNumber).join(", ");
  const rest = refusals.filter((r) => r.reasonCode !== "NotBeingHarvested" && r.reasonCode !== "LaneNotFound").map((r) => r.laneNumber).join(", ");
  return [
    of("NotBeingHarvested") && `luống ${of("NotBeingHarvested")} chưa có lô thu hoạch nào ghi nhận`,
    of("LaneNotFound") && `luống ${of("LaneNotFound")} không còn trên bè`,
    rest && `luống ${rest} chưa hoàn tất được lúc này`,
  ].filter(Boolean).join("; ");
}
