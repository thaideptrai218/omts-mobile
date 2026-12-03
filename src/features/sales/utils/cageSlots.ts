import type {
  CageGap, CageGridRow, CompareCage, LotWeighingSheet, LotWeighingSheetResponse, PendingCage, WeighingSide,
} from "@/features/sales/models/LotWeighing";

import { disputeFields, highlightedFirst } from "@/features/sales/utils/weighingDisputes";
import { num, parseNumber } from "@/utils/format";

/** Số lồng lớn nhất server nhận trên một phiếu cân. */
export const MAX_CAGES = 1000;

/** Số lồng liệt kê tối đa trong một câu báo thiếu, thừa; nhiều hơn thì thêm dấu "…". */
const NUMBERS_NAMED = 10;

/**
 * Số lồng của phiếu cân. Server mới trả `cageSlots`; bản cũ chưa có thì lấy số lồng lúc thu làm tròn lên (lô cũ có nửa lồng vẫn cân một lồng đầy),
 * không ít hơn số lồng đã có trên phiếu. Các trường của luồng báo sai mà server cũ chưa gửi được điền cùng lúc (`disputeFields`).
 */
export function withCageSlots(sheet: LotWeighingSheetResponse): LotWeighingSheet {
  const disputes = disputeFields(sheet);
  if (typeof sheet.cageSlots === "number" && sheet.cageSlots >= 0) return { ...sheet, ...disputes, cageSlots: sheet.cageSlots };
  const highest = Math.max(0, ...sheet.cages.map((c) => c.number), ...sheet.traderCages.map((c) => c.number));
  return { ...sheet, ...disputes, cageSlots: Math.max(Math.ceil(sheet.harvestedCages), highest) };
}

/** Số kg tính theo gam để so hai bên, tránh sai số của số thập phân (kg có tối đa 3 chữ số sau dấu phẩy). */
const grams = (kg: number) => Math.round(kg * 1000);

/** Hai số kg bằng nhau tới từng gam. */
export const sameKg = (a: number, b: number) => grams(a) === grams(b);

/** Kg của một lồng gõ vào: số lớn hơn 0, tối đa 3 chữ số thập phân; null khi sai. */
export function cageKg(text: string): number | null {
  const kg = parseNumber(text);
  return kg !== null && kg > 0 && Math.abs(grams(kg) - kg * 1000) < 1e-6 ? kg : null;
}

/** "48,5" để điền ô kg: dấu phẩy thập phân như người dùng gõ. */
export const kgText = (kg: number) => String(kg).replace(".", ",");

/**
 * Chữ gõ vào ô kg của lồng: chỉ giữ chữ số và dấu phẩy. Bàn phím tiếng Anh chỉ có dấu chấm, nên dấu chấm là phần thập phân: một lồng không bao giờ tới
 * nghìn kg, đọc "48.125" thành 48125 kg là sai.
 */
export const kgInput = (text: string) => text.replace(/\./g, ",").replace(/[^\d,]/g, "");

/** Lồng trong số đã thu mà HTX chưa cân, và lồng HTX cân nhiều hơn số đã thu. */
export function cageGap(cages: { number: number }[], cageSlots: number): CageGap {
  const weighed = new Set(cages.map((c) => c.number));
  const missing = Array.from({ length: cageSlots }, (_, i) => i + 1).filter((n) => !weighed.has(n));
  return { missing, extra: [...weighed].filter((n) => n > cageSlots).sort((a, b) => a - b) };
}

const numbersText = (numbers: number[]) => numbers.slice(0, NUMBERS_NAMED).join(", ") + (numbers.length > NUMBERS_NAMED ? "…" : "");

/** "Thiếu 2 lồng (3, 7) · Thừa 1 lồng (21)"; chuỗi rỗng khi đủ đúng số lồng đã thu. */
export function gapText({ missing, extra }: CageGap): string {
  return [
    missing.length > 0 ? `Thiếu ${num(missing.length, "lồng")} (${numbersText(missing)})` : "",
    extra.length > 0 ? `Thừa ${num(extra.length, "lồng")} (${numbersText(extra)})` : "",
  ].filter(Boolean).join(" · ");
}

/** Số của lồng thừa kế tiếp: thấp nhất trên `cageSlots` mà chưa có dòng nào; null khi phiếu cân đã đầy. */
export function nextExtra(cageSlots: number, shown: Iterable<number>): number | null {
  const taken = new Set(shown);
  for (let number = cageSlots + 1; number <= MAX_CAGES; number++) if (!taken.has(number)) return number;
  return null;
}

/** "lệch 1,5 kg" giữa số HTX và số thương lái; chuỗi rỗng khi khớp. */
export function kgGap(cooperative: number, trader: number): string {
  const diff = grams(cooperative) - grams(trader);
  return diff === 0 ? "" : `lệch ${num(Math.abs(diff) / 1000, "kg")}`;
}

/**
 * Các dòng của lưới phiếu cân (chốt 02/12/2026): mở sẵn một dòng cho từng lồng đã thu (1 … `cageSlots`), thêm lồng thừa đã có ở một trong hai bên, đang lưu, hoặc
 * người cân vừa thêm (`opened`). Lồng số N của hai bên đặt cạnh nhau theo SỐ LỒNG, không theo thứ tự cân. Dòng có `marks` nằm trên cùng. Hai bên lệch kg thì luôn báo;
 * một bên chưa cân thì chỉ báo khi HTX đã gửi số cân (đang cân dở thì thiếu là bình thường) và bên đó có cân lồng khác (thương lái không cân cùng thì không báo từng dòng).
 */
export function gridRows({ sheet, side, pending, opened, marks }: {
  sheet: Pick<LotWeighingSheet, "cageSlots" | "cages" | "traderCages" | "traderName" | "stage">;
  side: WeighingSide;
  pending: readonly PendingCage[];
  opened: number[];
  marks: Map<number, string>;
}): CageGridRow[] {
  const paired = side === "trader" || sheet.traderName !== null;
  const byNumber = (cages: CompareCage[]) => new Map(cages.map((c) => [c.number, c]));
  const own = byNumber(side === "trader" ? sheet.traderCages : sheet.cages);
  const other = byNumber(!paired ? [] : side === "trader" ? sheet.cages : sheet.traderCages);
  const writes = new Map(pending.map((p) => [p.number, p]));
  const numbers = new Set([
    ...Array.from({ length: sheet.cageSlots }, (_, i) => i + 1), ...own.keys(), ...other.keys(), ...writes.keys(), ...marks.keys(), ...opened,
  ]);
  const reportMissing = paired && sheet.stage !== null && sheet.stage !== "Weighing" && own.size > 0 && other.size > 0;
  const [me, them] = side === "trader" ? ["Bạn", "HTX"] : ["HTX", "Thương lái"];

  const rows = [...numbers].sort((a, b) => a - b).map((number): CageGridRow => {
    const mine = own.get(number) ?? null;
    const theirs = other.get(number) ?? null;
    const write = writes.get(number) ?? null;
    const kg = write && write.kind !== "remove" ? write.kg : mine?.kg ?? null;
    let note = "";
    if (kg !== null && theirs) note = kgGap(kg, theirs.kg);
    else if (reportMissing && kg !== null) note = `${them} chưa cân lồng này`;
    else if (reportMissing && theirs) note = `${me} chưa cân lồng này`;
    return { number, own: mine, other: theirs, kg, write, extra: number > sheet.cageSlots, note, mark: marks.get(number) ?? "" };
  });
  return highlightedFirst(rows, marks);
}
