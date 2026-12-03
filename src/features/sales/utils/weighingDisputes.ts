import type { LotCageDispute, TraderWeighingRow, WeighingSheetView, WeighingSide, WeighingStage } from "@/features/sales/models/LotWeighing";

import { num } from "@/utils/format";

/*
 * Số cân gửi qua lại giữa HTX và thương lái (chốt 02/12/2026): HTX hoàn tất phiếu cân là gửi cho thương lái; thương lái đồng ý, hoặc báo lồng cân sai kèm
 * số kg của mình và ghi chú; HTX cân lại hoặc giữ số kèm lý do rồi gửi lại, cho tới khi thương lái đồng ý. Lồng vừa bị báo sai, hoặc vừa được HTX trả lời,
 * đổi màu và nằm trên cùng phiếu cân, kèm một dòng chữ (không chỉ dựa vào màu). Thương lái báo được cả lồng HTX bỏ trống: kg của HTX lúc báo là 0, HTX cân
 * bổ sung hoặc ghi lý do không cân.
 */

/** Số kg tính theo gam để so, tránh sai số của số thập phân (kg có tối đa 3 chữ số sau dấu phẩy). */
const grams = (kg: number) => Math.round(kg * 1000);

/** Bước của một dòng "Phiếu cân của tôi"; phiếu đã chốt thì xong, không có `stage` thì suy ra từ việc đồng ý và lúc HTX gửi. */
export const rowStage = (row: Pick<TraderWeighingRow, "stage" | "agreed" | "weighedAt" | "closed" | "closure">): WeighingStage =>
  row.closed || row.closure ? "Agreed" : row.stage ?? (row.agreed ? "Agreed" : row.weighedAt === null ? "Weighing" : "AwaitingTrader");

/** Phiếu HTX đã gửi số cân và đang chờ thương lái lên đầu trang; các phiếu khác giữ thứ tự của server (mới thu trước). */
export const sortTraderRows = (rows: TraderWeighingRow[]): TraderWeighingRow[] =>
  rows.map((row, index) => ({ row, index }))
    .sort((a, b) => Number(rowStage(b.row) === "AwaitingTrader") - Number(rowStage(a.row) === "AwaitingTrader") || a.index - b.index)
    .map(({ row }) => row);

/** Lồng của lần báo sai còn chờ HTX trả lời. */
export const openDisputes = (sheet: Pick<WeighingSheetView, "stage" | "disputes">): LotCageDispute[] =>
  sheet.stage === "AwaitingCooperative" ? sheet.disputes.filter((d) => d.answer === null) : [];

/** "Thương lái: 45 kg · Lồng này cân thiếu". */
export const traderClaimText = (d: LotCageDispute) => `Thương lái: ${num(d.traderKg, "kg")}${d.traderNote ? ` · ${d.traderNote}` : ""}`;

/** HTX có cân lồng đó lúc thương lái báo: kg 0 là chưa cân; số đang bị ẩn (null) thì coi là có cân. */
const wasWeighed = (d: LotCageDispute) => d.cooperativeKg === null || d.cooperativeKg > 0;

/** Số kg của HTX lúc thương lái báo: 0 là HTX chưa cân lồng đó. */
export const reportedKgText = (d: LotCageDispute) => (d.cooperativeKg === null ? "đang ẩn số" : d.cooperativeKg > 0 ? num(d.cooperativeKg, "kg") : "chưa cân");

/** "HTX cân lại: 48,5 → 46 kg", "HTX cân bổ sung: 46 kg", "HTX giữ 48,5 kg: lý do", "HTX không cân lồng này: lý do"; chuỗi rỗng khi HTX chưa trả lời. */
export function answerText(d: LotCageDispute): string {
  if (!d.answer) return "";
  const { kind, kg, note } = d.answer;
  const reason = note ? `: ${note}` : "";
  if (kg === null) return kind === "Kept" ? `HTX giữ số${reason}` : `HTX đã cân lại${note ? ` · ${note}` : ""}`;
  if (kg <= 0) return `${wasWeighed(d) ? "HTX bỏ lồng này" : "HTX không cân lồng này"}${reason}`;
  if (kind === "Kept") return `HTX giữ ${num(kg, "kg")}${reason}`;
  if (d.cooperativeKg === null) return `HTX cân lại: ${num(kg, "kg")}${note ? ` · ${note}` : ""}`;
  return `${d.cooperativeKg > 0 ? `HTX cân lại: ${num(d.cooperativeKg)} → ${num(kg, "kg")}` : `HTX cân bổ sung: ${num(kg, "kg")}`}${note ? ` · ${note}` : ""}`;
}

/**
 * Lồng cần làm nổi trên phiếu cân của mỗi bên, theo số lồng, kèm dòng chữ giải thích:
 * - HTX, khi thương lái vừa báo sai: các lồng bị báo và số kg, ghi chú của thương lái;
 * - thương lái, khi HTX vừa gửi lại: các lồng HTX đã trả lời (cân lại hay giữ số); khi đang chờ HTX: các lồng mình đã báo.
 */
export function highlightedCages(sheet: Pick<WeighingSheetView, "stage" | "disputes">, side: WeighingSide): Map<number, string> {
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
  if (currentKg !== null && d.cooperativeKg !== null && grams(currentKg) !== grams(d.cooperativeKg)) return "reweighed";
  return keptNote.trim() ? "kept" : "open";
}

/** Câu trả lời đang có cho một lồng bị báo sai, hiện trên phiếu của HTX trước khi gửi lại. */
export function answerStateText(d: LotCageDispute, currentKg: number | null, keptNote: string): string {
  const reported = wasWeighed(d);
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
  return wasWeighed(d) ? "Bỏ lồng" : "Không cân";
}

/** Lồng thương lái báo sai được: lồng mà một trong hai bên đã cân. Giống cách server cho báo (`MayReport`). */
export function reportableNumbers(sheet: Pick<WeighingSheetView, "cages" | "traderCages">): number[] {
  const numbers = new Set([...sheet.cages.map((c) => c.number), ...sheet.traderCages.map((c) => c.number)]);
  return [...numbers].sort((a, b) => a - b);
}

/** Lồng chọn sẵn khi mở "Báo lồng cân sai": thương lái đã cân mà HTX bỏ trống, hoặc hai bên lệch kg (số HTX đang ẩn thì chưa biết lệch). */
export function suggestedReports(sheet: Pick<WeighingSheetView, "cages" | "traderCages">): number[] {
  const ours = new Map(sheet.cages.map((c) => [c.number, c.kg]));
  return sheet.traderCages
    .filter((c) => {
      const kg = ours.get(c.number);
      return kg === undefined || (kg !== null && grams(kg) !== grams(c.kg));
    })
    .map((c) => c.number)
    .sort((a, b) => a - b);
}
