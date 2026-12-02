import type {
  LotCageDispute, LotWeighingSheet, LotWeighingSheetResponse, TraderWeighingRow, WeighingSide, WeighingStage,
} from "@/features/sales/models/LotWeighing";

import { num } from "@/utils/format";

/*
 * Số cân gửi qua lại giữa HTX và thương lái (chốt 02/12/2026): HTX hoàn tất phiếu cân là gửi cho thương lái; thương lái đồng ý, hoặc báo lồng cân sai kèm
 * số kg của mình và ghi chú; HTX cân lại hoặc giữ số kèm lý do rồi gửi lại, cho tới khi thương lái đồng ý. Lồng vừa bị báo sai, hoặc vừa được HTX trả lời,
 * đổi màu và nằm trên cùng phiếu cân, kèm một dòng chữ (không chỉ dựa vào màu). Thương lái báo được cả lồng HTX bỏ trống: kg của HTX lúc báo là 0, HTX cân
 * bổ sung hoặc ghi lý do không cân.
 */

/** Số kg tính theo gam để so, tránh sai số của số thập phân (kg có tối đa 3 chữ số sau dấu phẩy). */
const grams = (kg: number) => Math.round(kg * 1000);

/**
 * Bước của lô khi server cũ chưa gửi `stage`: lô không có thương lái thì null; đã đồng ý; HTX chưa hoàn tất hoặc có lồng sửa chưa hoàn tất lại;
 * còn lại là đã gửi, chờ thương lái.
 */
function legacyStage(sheet: LotWeighingSheetResponse): WeighingStage | null {
  if (!sheet.traderName) return null;
  if (sheet.agreement) return "Agreed";
  return sheet.weighedKg === null || sheet.needsCompleting ? "Weighing" : "AwaitingTrader";
}

/** Các trường của luồng báo sai mà server cũ chưa gửi: bước của lô, lần báo, các lồng bị báo và quyền báo sai. */
export const disputeFields = (sheet: LotWeighingSheetResponse): Pick<LotWeighingSheet, "stage" | "round" | "disputes" | "canDispute"> => ({
  stage: sheet.stage === undefined ? legacyStage(sheet) : sheet.stage,
  round: sheet.round ?? null,
  disputes: sheet.disputes ?? [],
  canDispute: sheet.canDispute ?? false,
});

/** Bước của một dòng "Phiếu cân của tôi"; server cũ chưa gửi `stage` thì suy ra từ việc đồng ý và số HTX đã chốt. */
export const rowStage = (row: TraderWeighingRow): WeighingStage =>
  row.stage ?? (row.agreed ? "Agreed" : row.weighedKg === null ? "Weighing" : "AwaitingTrader");

/** Lô HTX đã gửi số cân và đang chờ thương lái lên đầu trang; các lô khác giữ thứ tự của server (mới thu trước). */
export const sortTraderRows = (rows: TraderWeighingRow[]): TraderWeighingRow[] =>
  rows.map((row, index) => ({ row, index }))
    .sort((a, b) => Number(rowStage(b.row) === "AwaitingTrader") - Number(rowStage(a.row) === "AwaitingTrader") || a.index - b.index)
    .map(({ row }) => row);

/** Lồng của lần báo sai còn chờ HTX trả lời. */
export const openDisputes = (sheet: Pick<LotWeighingSheet, "stage" | "disputes">): LotCageDispute[] =>
  sheet.stage === "AwaitingCooperative" ? sheet.disputes.filter((d) => d.answer === null) : [];

/** "Thương lái: 45 kg · Lồng này cân thiếu". */
export const traderClaimText = (d: LotCageDispute) => `Thương lái: ${num(d.traderKg, "kg")}${d.traderNote ? ` · ${d.traderNote}` : ""}`;

/** Số kg của HTX lúc thương lái báo: 0 là HTX chưa cân lồng đó. */
export const reportedKgText = (d: LotCageDispute) => (d.cooperativeKg > 0 ? num(d.cooperativeKg, "kg") : "chưa cân");

/** "HTX cân lại: 48,5 → 46 kg", "HTX cân bổ sung: 46 kg", "HTX giữ 48,5 kg: lý do", "HTX không cân lồng này: lý do"; chuỗi rỗng khi HTX chưa trả lời. */
export function answerText(d: LotCageDispute): string {
  if (!d.answer) return "";
  const { kind, kg, note } = d.answer;
  const reason = note ? `: ${note}` : "";
  if (kg <= 0) return `${d.cooperativeKg > 0 ? "HTX bỏ lồng này" : "HTX không cân lồng này"}${reason}`;
  if (kind === "Kept") return `HTX giữ ${num(kg, "kg")}${reason}`;
  return `${d.cooperativeKg > 0 ? `HTX cân lại: ${num(d.cooperativeKg)} → ${num(kg, "kg")}` : `HTX cân bổ sung: ${num(kg, "kg")}`}${note ? ` · ${note}` : ""}`;
}

/**
 * Lồng cần làm nổi trên phiếu cân của mỗi bên, theo số lồng, kèm dòng chữ giải thích:
 * - HTX, khi thương lái vừa báo sai: các lồng bị báo và số kg, ghi chú của thương lái;
 * - thương lái, khi HTX vừa gửi lại: các lồng HTX đã trả lời (cân lại hay giữ số); khi đang chờ HTX: các lồng mình đã báo.
 */
export function highlightedCages(sheet: Pick<LotWeighingSheet, "stage" | "disputes">, side: WeighingSide): Map<number, string> {
  const marks = new Map<number, string>();
  if (side === "cooperative") {
    for (const d of openDisputes(sheet)) marks.set(d.cageNumber, traderClaimText(d));
    return marks;
  }
  if (sheet.stage === "AwaitingTrader") {
    for (const d of sheet.disputes) if (d.answer) marks.set(d.cageNumber, answerText(d));
  } else if (sheet.stage === "AwaitingCooperative") {
    for (const d of sheet.disputes) if (!d.answer) marks.set(d.cageNumber, `Bạn báo ${num(d.traderKg, "kg")}${d.traderNote ? ` · ${d.traderNote}` : ""}, chờ HTX trả lời`);
  }
  return marks;
}

/** Lồng được làm nổi lên đầu, theo số lồng; các lồng khác theo số lồng. */
export const highlightedFirst = <T extends { number: number }>(items: T[], marks: Map<number, string>): T[] =>
  [...items].sort((a, b) => Number(marks.has(b.number)) - Number(marks.has(a.number)) || a.number - b.number);

/**
 * HTX trả lời một lồng bị báo sai, theo số đang có trên phiếu (`currentKg` null: lồng không có trên phiếu): cân lại hay cân bổ sung (kg khác lúc bị báo),
 * hoặc có lý do (giữ số, không cân, bỏ lồng). Giống cách server tính.
 */
export function disputeAnswer(d: LotCageDispute, currentKg: number | null, keptNote: string): "reweighed" | "kept" | "open" {
  if (currentKg !== null && grams(currentKg) !== grams(d.cooperativeKg)) return "reweighed";
  return keptNote.trim() ? "kept" : "open";
}

/** Câu trả lời đang có cho một lồng bị báo sai, hiện trên phiếu của HTX trước khi gửi lại. */
export function answerStateText(d: LotCageDispute, currentKg: number | null, keptNote: string): string {
  const reported = d.cooperativeKg > 0;
  switch (disputeAnswer(d, currentKg, keptNote)) {
    case "reweighed":
      return `${reported ? "Đã cân lại" : "Đã cân bổ sung"}: ${num(currentKg, "kg")}`;
    case "kept":
      return `${currentKg !== null ? "Giữ số" : reported ? "Bỏ lồng này" : "Không cân"}: ${keptNote.trim()}`;
    default:
      return currentKg !== null ? "Chưa trả lời" : reported ? "Lồng đã xóa khỏi phiếu: cân lại, hoặc ghi lý do bỏ" : "Chưa cân, chưa có lý do";
  }
}

/** Chữ của việc trả lời bằng lý do: giữ số lồng đã cân, không cân lồng còn trống, hay bỏ lồng đã xóa khỏi phiếu. */
export function keepLabel(d: LotCageDispute, currentKg: number | null): string {
  if (currentKg !== null) return "Giữ số";
  return d.cooperativeKg > 0 ? "Bỏ lồng" : "Không cân";
}

/** Lồng thương lái báo sai được: lồng trong số đã thu (kể cả HTX bỏ trống), và lồng thừa mà một trong hai bên đã cân. Giống cách server cho báo. */
export function reportableNumbers(sheet: Pick<LotWeighingSheet, "cageSlots" | "cages" | "traderCages">): number[] {
  const numbers = new Set([
    ...Array.from({ length: sheet.cageSlots }, (_, i) => i + 1), ...sheet.cages.map((c) => c.number), ...sheet.traderCages.map((c) => c.number),
  ]);
  return [...numbers].sort((a, b) => a - b);
}

/** Lồng chọn sẵn khi mở "Báo lồng cân sai": thương lái đã cân mà HTX bỏ trống, hoặc hai bên lệch kg. */
export function suggestedReports(sheet: Pick<LotWeighingSheet, "cages" | "traderCages">): number[] {
  const ours = new Map(sheet.cages.map((c) => [c.number, c.kg]));
  return sheet.traderCages
    .filter((c) => !ours.has(c.number) || grams(ours.get(c.number)!) !== grams(c.kg))
    .map((c) => c.number)
    .sort((a, b) => a - b);
}
