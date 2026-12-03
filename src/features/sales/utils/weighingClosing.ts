import type { TraderWeighingRow, WeighingSheetRow, WeighingSheetView, WeighingSide } from "@/features/sales/models/LotWeighing";

import { cagesText } from "@/features/sales/utils/cageSlots";

/*
 * Khớp từng lồng rồi chốt phiếu cân (chốt 03/12/2026, OMTS-223): ở cảng chỉ có một cái cân nên hai bên phải trùng số lồng và kg ở mọi lồng thì thương lái mới đồng ý được; đồng ý rồi
 * Chủ HTX chốt phiếu, hai bên khóa. Không khớp được thì hai bên trao đổi bên ngoài, cuối cùng Chủ HTX chốt hộ kèm lý do. Thương lái chưa nhập đủ các lồng HTX đã cân thì chưa thấy kg của HTX.
 * Server quyết định mọi bước; server bản cũ chưa gửi các trường này thì màn hình chạy như trước, không có nút chốt.
 */

/** Phiếu này cần thương lái khớp, đồng ý rồi chốt: có thương lái, và server đã gửi các trường của việc chốt. */
export const needsClosing = (sheet: Pick<WeighingSheetView, "traderName" | "mismatchedCages">): boolean =>
  sheet.traderName !== null && sheet.mismatchedCages !== undefined;

/**
 * Phiếu đã chốt thì khóa cả hai bên, dù server có gửi cờ sửa hay không: không cân, không đổi đơn, không chuyển lồng, không đồng ý hay báo sai. Bước của số cân coi như đã xong
 * (chốt hộ thì thương lái có thể còn đang báo sai).
 */
export const lockClosed = (sheet: WeighingSheetView): WeighingSheetView =>
  sheet.closure
    ? { ...sheet, canEdit: false, canChangeOrder: false, canMoveCages: false, canAgree: false, canDispute: false, needsAgreement: false, stage: sheet.stage === null ? null : "Agreed" }
    : sheet;

type Closable = Pick<WeighingSheetRow | TraderWeighingRow, "closed" | "closure">;

/** Dòng của danh sách phiếu đã chốt. */
export const isRowClosed = (row: Closable): boolean => row.closed === true || !!row.closure;

/** Server có gửi cờ đã chốt trong danh sách: phiếu đồng ý xong còn chờ Chủ HTX chốt. */
export const rowNeedsClosing = (row: Closable): boolean => row.closed !== undefined || row.closure !== undefined;

/** Lồng HTX đã cân mà thương lái chưa nhập: còn thiếu thì thương lái chưa thấy kg của HTX. */
export function missingByTrader(sheet: Pick<WeighingSheetView, "cages" | "traderCages">): number[] {
  const entered = new Set(sheet.traderCages.map((c) => c.number));
  return sheet.cages.map((c) => c.number).filter((n) => !entered.has(n)).sort((a, b) => a - b);
}

/**
 * Vì sao hai bên chưa khớp, theo `mismatchedCages` của server: lồng lệch kg, lồng một bên chưa cân. Đang cân dở thì một bên cân trước là bình thường, nên lồng thiếu
 * chỉ nói ra khi HTX đã hoàn tất phiếu.
 */
export function mismatchLines(
  sheet: Pick<WeighingSheetView, "cages" | "traderCages" | "traderName" | "weighedAt" | "mismatchedCages">,
  side: WeighingSide,
): string[] {
  const wrong = [...(sheet.mismatchedCages ?? [])].sort((a, b) => a - b);
  const ours = new Set(sheet.cages.map((c) => c.number));
  const theirs = new Set(sheet.traderCages.map((c) => c.number));
  const different = wrong.filter((n) => ours.has(n) && theirs.has(n));
  const lines = different.length > 0 ? [`Lệch kg ${cagesText(different)}`] : [];
  if (sheet.weighedAt === null) return lines;
  const trader = side === "trader" ? "Bạn" : sheet.traderName ?? "Thương lái";
  const onlyOurs = wrong.filter((n) => ours.has(n) && !theirs.has(n));
  const onlyTheirs = wrong.filter((n) => theirs.has(n) && !ours.has(n));
  if (onlyOurs.length > 0) lines.push(`${trader} chưa cân ${cagesText(onlyOurs)} HTX đã cân`);
  if (onlyTheirs.length > 0) lines.push(`HTX chưa cân ${cagesText(onlyTheirs)} ${side === "trader" ? "bạn" : trader} đã cân`);
  return lines;
}
