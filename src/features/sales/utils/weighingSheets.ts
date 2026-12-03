import type { LotWeighingSummary, WeighingLotRow, WeighingSheetRow, WeighingSheetView } from "@/features/sales/models/LotWeighing";
import type { Label } from "@/models/UI";

import { isRowClosed, rowNeedsClosing } from "@/features/sales/utils/weighingClosing";
import { lotStatusLabel } from "@/features/sales/utils/lotStatus";
import { num } from "@/utils/format";

/*
 * Phiếu cân của lô (chốt 03/12/2026, OMTS-223): một lô có một hay nhiều phiếu, mỗi phiếu cho tối đa một đơn. Số lồng đã thu là của cả lô: mọi phiếu cộng lại không cân quá số đó.
 * Cách tính số ô mở sẵn của mỗi phiếu giống bản web.
 */

/** Phiếu của hàng chưa gắn đơn. */
export const FREE_SHEET = "Hàng chưa gắn đơn";

/** Phiếu cân cho ai: tên khách, "Khách lẻ" khi đơn không có khách, hoặc hàng chưa gắn đơn. */
export const sheetCustomer = (sheet: { customerName: string | null; orderCode: string | null }) =>
  sheet.customerName || (sheet.orderCode ? "Khách lẻ" : FREE_SHEET);

/** Phiếu đang tới đâu, bằng chữ; việc HTX phải làm đứng trước. */
export function sheetState(sheet: WeighingSheetRow): Label {
  if (sheet.invoiced) return { text: "Đã có hóa đơn", tone: "success" };
  if (isRowClosed(sheet)) return { text: sheet.closure?.onBehalfReason ? "Đã chốt hộ" : "Đã chốt", tone: "success" };
  if (sheet.stage === "AwaitingCooperative") return { text: "Bị báo sai, cần trả lời", tone: "danger" };
  if (sheet.completed && sheet.needsCompleting) return { text: "Cần hoàn tất lại", tone: "warning" };
  if (sheet.completed && sheet.agreed && rowNeedsClosing(sheet)) return { text: "Thương lái đã đồng ý, chờ bạn chốt", tone: "warning" };
  if (sheet.completed && sheet.agreed) return { text: "Thương lái đã đồng ý", tone: "success" };
  if (sheet.completed && sheet.needsAgreement) return { text: "Chờ thương lái đồng ý", tone: "neutral" };
  if (sheet.completed) return { text: "Đã hoàn tất", tone: "success" };
  return sheet.cageCount > 0 ? { text: "Đang cân", tone: "warning" } : { text: "Chưa cân", tone: "neutral" };
}

/** Việc của lô trong danh sách cân tại cảng: bị báo sai, chờ cân, còn phiếu chưa xong, hay bước của số cân gửi qua lại. */
export function lotState(lot: WeighingLotRow): Label {
  if (lot.weighingStage === "AwaitingCooperative") return { text: "Bị báo sai, cần trả lời", tone: "danger" };
  if (lot.weighedAt === null) return { text: "Chờ cân", tone: "warning" };
  if (lot.completedSheetCount < lot.sheetCount) {
    return lot.sheetCount > 1
      ? { text: `Xong ${num(lot.completedSheetCount)}/${num(lot.sheetCount)} phiếu cân`, tone: "warning" }
      : { text: "Có lồng sửa, chưa hoàn tất lại", tone: "warning" };
  }
  if (lot.weighingStage === "AwaitingTrader") return { text: "Chờ thương lái đồng ý", tone: "neutral" };
  if (lot.weighingStage === "Agreed") return { text: "Thương lái đã đồng ý", tone: "success" };
  return { text: lotStatusLabel(lot.statusId, lot.status).text, tone: "neutral" };
}

/** Số lồng của lô: "Thu 20 lồng · đã cân 17 lồng · còn 3 lồng chưa cân". */
export function lotCagesText(harvested: number, weighed: number): string {
  const left = harvested - weighed;
  const rest = left > 0 ? `còn ${num(left, "lồng")} chưa cân` : left < 0 ? `thừa ${num(-left, "lồng")}` : "đã cân đủ";
  return `Thu ${num(harvested, "lồng")} · đã cân ${num(weighed, "lồng")} · ${rest}`;
}

/** Số lồng đã cân của cả lô, với phiếu đang mở lấy số mới nhất trên màn (`here`: lồng đã lưu và lồng đang thêm) thay cho số lúc đọc danh sách phiếu. */
export const lotWeighedCages = (lot: LotWeighingSummary, sheetId: string, here: number): number =>
  lot.weighedCages - (lot.sheets.find((s) => s.sheetId === sheetId)?.cageCount ?? 0) + here;

/** Kg trung bình một lồng của lô: kg ước lúc thu chia số lồng đã thu; 0 khi chưa có số liệu. */
const kgPerCage = (sheet: Pick<WeighingSheetView, "harvestedCages" | "estimatedKg">) =>
  sheet.harvestedCages > 0 && sheet.estimatedKg > 0 ? sheet.estimatedKg / sheet.harvestedCages : 0;

/** Số lồng một đơn cần: kg đặt chia kg trung bình một lồng, phần lẻ tính thêm một lồng; 0 khi không tính được. */
const orderCages = (orderKg: number | null, perCage: number) => (orderKg && orderKg > 0 && perCage > 0 ? Math.ceil(orderKg / perCage - 1e-9) : 0);

/** Số lồng đơn của phiếu cần; 0 khi phiếu chưa gắn đơn hoặc không tính được. */
export const askedCages = (sheet: Pick<WeighingSheetView, "salesOrderId" | "orderKg" | "harvestedCages" | "estimatedKg">): number =>
  sheet.salesOrderId ? orderCages(sheet.orderKg, kgPerCage(sheet)) : 0;

/**
 * Số ô mở sẵn của một phiếu: phiếu của đơn mở đủ số lồng đơn cần (không quá số lồng đã thu); phiếu chưa gắn đơn mở số lồng còn lại của lô sau khi trừ phần của các phiếu khác.
 * Thương lái không thấy các phiếu khác (`lot` null) thì lấy theo đơn. Cân nhiều hơn số ô mở sẵn thì bấm "Thêm lồng".
 */
export function sheetSlots(
  sheet: Pick<WeighingSheetView, "sheetId" | "salesOrderId" | "orderKg" | "harvestedCages" | "estimatedKg">,
  lot: LotWeighingSummary | null,
): number {
  const harvested = Math.ceil(sheet.harvestedCages);
  const asked = askedCages(sheet);
  if (asked > 0) return Math.min(asked, harvested);
  const perCage = kgPerCage(sheet);
  const others = (lot?.sheets ?? [])
    .filter((s) => s.sheetId !== sheet.sheetId)
    .reduce((sum, s) => sum + Math.max(s.salesOrderId ? orderCages(s.orderKg, perCage) : 0, s.cageCount), 0);
  return Math.max(0, harvested - others);
}

/** Lô còn lồng chưa cân mà chưa có phiếu nào nhận hàng chưa gắn đơn: mời tạo phiếu đó. */
export const canStartFreeSheet = (lot: LotWeighingSummary): boolean =>
  lot.canWeigh && lot.weighedCages < lot.harvestedCages && !lot.sheets.some((s) => s.salesOrderId === null && !s.invoiced);

/** Phiếu nhận được lồng chuyển từ phiếu đang mở: phiếu khác của lô, chưa chốt, chưa có hóa đơn; phiếu đã hoàn tất thì chỉ Chủ HTX chuyển vào. */
export const moveTargets = (sheet: Pick<WeighingSheetView, "sheetId" | "canMoveCages">, lot: LotWeighingSummary, owner: boolean): WeighingSheetRow[] =>
  sheet.canMoveCages ? lot.sheets.filter((s) => s.sheetId !== sheet.sheetId && !s.invoiced && !isRowClosed(s) && (owner || !s.completed)) : [];

/** Phiếu xóa được: Chủ HTX, chưa có lồng ở cả hai bên, chưa hoàn tất, chưa bị báo sai, và lô còn phiếu khác. Server kiểm tra lại. */
export const canDeleteSheet = (sheet: WeighingSheetView, lot: LotWeighingSummary): boolean =>
  sheet.canChangeOrder && sheet.cages.length === 0 && sheet.traderCages.length === 0 && !sheet.completed && sheet.disputes.length === 0 && lot.sheets.length > 1;
