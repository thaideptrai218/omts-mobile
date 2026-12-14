import type { HarvestLot } from "@/features/farming/models/HarvestLot";
import type { DisposalDraft, DisposalFilter, DisposalItem, DisposalLineDraft, OysterDisposal, SaveDisposal } from "@/features/farming/models/OysterDisposal";
import type { Label } from "@/models/UI";
import { dateTime, fromLocalInput, num, parseNumber } from "@/utils/format";

/** Trạng thái phiếu xuất hủy (Status catalog của backend). */
export const DISPOSAL_STATUS = { draft: 4301, completed: 4302, cancelled: 4303 } as const;

export const DISPOSAL_LIMITS = { text: 1000, note: 500 } as const;

export const DISPOSAL_FILTERS: [DisposalFilter, string][] = [["All", "Tất cả"], ["Draft", "Phiếu tạm"], ["Completed", "Hoàn thành"], ["Cancelled", "Đã hủy"]];

const STATUS: Record<number, Label> = {
  [DISPOSAL_STATUS.draft]: { text: "Phiếu tạm", tone: "warning" },
  [DISPOSAL_STATUS.completed]: { text: "Hoàn thành", tone: "success" },
  [DISPOSAL_STATUS.cancelled]: { text: "Đã hủy", tone: "neutral" },
};

export const disposalLabel = (statusId: number): Label => STATUS[statusId] ?? { text: "Không rõ", tone: "neutral" };

export const disposalMeta = (item: DisposalItem) => [dateTime(item.disposedAt), `vùng ${item.zoneCode}`, item.reason].filter(Boolean).join(" · ");

export const emptyDisposal = (zoneId = ""): DisposalDraft => ({ zoneId, disposedAt: "", reason: "", notes: "", lines: [] });

/** Mỗi sản phẩm lô còn hàng là một dòng; sản phẩm đã có dòng của lô này thì bỏ qua. */
export function linesOfLot(lot: HarvestLot, existing: readonly DisposalLineDraft[] = []): DisposalLineDraft[] {
  return (lot.productStocks ?? [])
    .filter((stock) => stock.remainingKg > 0 && !existing.some((l) => l.lotId === lot.id && l.productId === stock.productId))
    .map((stock) => ({ productId: stock.productId, productName: stock.productName, lotId: lot.id, lotCode: lot.lotCode, kg: "", note: "", availableKg: stock.remainingKg }));
}

/** Số kg lô còn của sản phẩm cho phiếu này: phiếu đã hoàn thành được dùng lại phần nó đang giữ. */
function availableFor(disposal: OysterDisposal, productId: string, lot: HarvestLot | undefined): number | null {
  const stock = lot?.productStocks?.find((s) => s.productId === productId);
  if (!lot || !stock) return null;
  const held = disposal.statusId === DISPOSAL_STATUS.completed
    ? disposal.lines.filter((l) => l.productId === productId && l.harvestLotId === lot.id).reduce((sum, l) => sum + l.kg, 0) : 0;
  return Number((Math.max(stock.remainingKg, 0) + held).toFixed(3));
}

/** Phiếu đang sửa (`asCopy` false) hoặc chép từ phiếu khác; `lots` là các lô đọc được của phiếu. */
export function disposalDraft(disposal: OysterDisposal, lots: readonly HarvestLot[], asCopy: boolean): DisposalDraft {
  const source = asCopy ? { ...disposal, statusId: DISPOSAL_STATUS.draft } : disposal;
  return {
    zoneId: disposal.zoneId, disposedAt: "", reason: disposal.reason ?? "", notes: disposal.notes ?? "",
    lines: disposal.lines.map((l) => ({
      productId: l.productId, productName: l.productName, lotId: l.harvestLotId, lotCode: l.lotCode, kg: num(l.kg), note: l.note ?? "",
      availableKg: availableFor(source, l.productId, lots.find((lot) => lot.id === l.harvestLotId)),
    })),
  };
}

export const disposalTotal = (draft: DisposalDraft) => draft.lines.reduce((sum, l) => sum + (parseNumber(l.kg) ?? 0), 0);

/** Lỗi của phiếu trước khi gửi; chuỗi rỗng là hợp lệ. `finishing`: phiếu hoàn thành (hoặc đã hoàn thành), phải có dòng, lý do và không quá số kg còn. */
export function disposalError(draft: DisposalDraft, finishing: boolean): string {
  if (!draft.zoneId) return "Chọn vùng nuôi.";
  for (const [i, line] of draft.lines.entries()) {
    const kg = parseNumber(line.kg);
    const name = `Dòng ${i + 1} (${line.productName}, lô ${line.lotCode})`;
    if (kg === null || kg <= 0) return `${name}: nhập số kg lớn hơn 0, hoặc bỏ dòng này.`;
    if (Number(kg.toFixed(3)) !== kg) return `${name}: số kg chỉ được tối đa 3 chữ số sau dấu phẩy.`;
    if (finishing && line.availableKg !== null && kg > line.availableKg) return `${name}: lô chỉ còn ${num(line.availableKg, "kg")}.`;
  }
  if (!finishing) return "";
  if (!draft.lines.length) return "Thêm ít nhất một lô cần xuất hủy.";
  return draft.reason.trim() ? "" : "Nhập lý do xuất hủy.";
}

export const disposalBody = (draft: DisposalDraft, complete: boolean, rowVersion: string | null): SaveDisposal => ({
  code: null,
  disposedAt: draft.disposedAt ? fromLocalInput(draft.disposedAt) : null,
  zoneId: draft.zoneId,
  reason: draft.reason.trim() || null,
  notes: draft.notes.trim() || null,
  lines: draft.lines.map((l) => ({ productId: l.productId, harvestLotId: l.lotId, kg: parseNumber(l.kg), note: l.note.trim() || null })),
  complete,
  rowVersion,
});
