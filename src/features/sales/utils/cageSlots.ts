import type { CageGridRow, CompareCage, PendingCage, WeighingSheetView, WeighingSide } from "@/features/sales/models/LotWeighing";

import { highlightedFirst } from "@/features/sales/utils/weighingDisputes";
import { num, parseNumber } from "@/utils/format";

/** Số lồng lớn nhất server nhận trên một phiếu cân. */
export const MAX_CAGES = 1000;

/** Số lồng liệt kê tối đa trong một câu; nhiều hơn thì thêm dấu "…". */
const NUMBERS_NAMED = 10;

/** Số kg tính theo gam để so hai bên, tránh sai số của số thập phân (kg có tối đa 3 chữ số sau dấu phẩy). */
const grams = (kg: number) => Math.round(kg * 1000);

/** Hai số kg bằng nhau tới từng gam; hai số cùng bị ẩn coi là bằng nhau. */
export const sameKg = (a: number | null, b: number | null) => (a === null || b === null ? a === b : grams(a) === grams(b));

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

/** Ô mở sẵn của phiếu mà HTX chưa cân. */
export function blankNumbers(cages: { number: number }[], slots: number): number[] {
  const weighed = new Set(cages.map((c) => c.number));
  return Array.from({ length: slots }, (_, i) => i + 1).filter((n) => !weighed.has(n));
}

/** Lồng thương lái đã cân mà HTX chưa cân. */
export function unweighedByCooperative(sheet: Pick<WeighingSheetView, "cages" | "traderCages">): number[] {
  const weighed = new Set(sheet.cages.map((c) => c.number));
  return sheet.traderCages.map((c) => c.number).filter((n) => !weighed.has(n)).sort((a, b) => a - b);
}

/** "2 lồng (3, 7)": số lồng và tên từng lồng, nhiều hơn 10 lồng thì thêm dấu "…"; chuỗi rỗng khi không có. */
export const cagesText = (numbers: number[]): string =>
  numbers.length === 0 ? "" : `${num(numbers.length, "lồng")} (${numbers.slice(0, NUMBERS_NAMED).join(", ")}${numbers.length > NUMBERS_NAMED ? "…" : ""})`;

/** Số của lồng thêm kế tiếp: thấp nhất chưa có dòng nào; null khi phiếu cân đã đầy. */
export function nextNumber(shown: Iterable<number>): number | null {
  const taken = new Set(shown);
  for (let number = 1; number <= MAX_CAGES; number++) if (!taken.has(number)) return number;
  return null;
}

/** "lệch 1,5 kg" giữa số HTX và số thương lái; chuỗi rỗng khi khớp, hoặc khi số một bên đang bị ẩn. */
export function kgGap(cooperative: number | null, trader: number | null): string {
  if (cooperative === null || trader === null) return "";
  const diff = grams(cooperative) - grams(trader);
  return diff === 0 ? "" : `lệch ${num(Math.abs(diff) / 1000, "kg")}`;
}

/**
 * Các dòng của lưới phiếu cân: mở sẵn `slots` ô (xem `sheetSlots`), thêm lồng đã có ở một trong hai bên, đang lưu, hoặc người cân vừa thêm (`opened`).
 * Lồng số N của hai bên đặt cạnh nhau theo SỐ LỒNG, không theo thứ tự cân. Dòng có `marks` nằm trên cùng. Hai bên lệch kg thì luôn báo;
 * một bên chưa cân thì chỉ báo khi HTX đã gửi số cân (đang cân dở thì thiếu là bình thường) và bên đó có cân lồng khác (thương lái không cân cùng thì không báo từng dòng).
 * `mismatched` theo `mismatchedCages` của server, trừ lồng vừa được sửa khớp mà đang lưu.
 * `locked`: phiếu đã khóa thì ô chỉ hiện số đã lưu, số của thao tác chưa lưu được xem ở dòng lỗi của lồng.
 */
export function gridRows({ sheet, side, slots, pending, opened, marks, locked = false }: {
  sheet: Pick<WeighingSheetView, "cages" | "traderCages" | "traderName" | "stage" | "mismatchedCages">;
  side: WeighingSide;
  slots: number;
  pending: readonly PendingCage[];
  opened: number[];
  marks: Map<number, string>;
  locked?: boolean;
}): CageGridRow[] {
  const paired = side === "trader" || sheet.traderName !== null;
  const byNumber = (cages: CompareCage[]) => new Map(cages.map((c) => [c.number, c]));
  const own = byNumber(side === "trader" ? sheet.traderCages : sheet.cages);
  const other = byNumber(!paired ? [] : side === "trader" ? sheet.cages : sheet.traderCages);
  const writes = new Map(pending.map((p) => [p.number, p]));
  const numbers = new Set([
    ...Array.from({ length: slots }, (_, i) => i + 1), ...own.keys(), ...other.keys(), ...writes.keys(), ...marks.keys(), ...opened,
  ]);
  const reportMissing = paired && sheet.stage !== null && sheet.stage !== "Weighing" && own.size > 0 && other.size > 0;
  const [me, them] = side === "trader" ? ["Bạn", "HTX"] : ["HTX", "Thương lái"];
  const wrong = new Set(sheet.mismatchedCages ?? []);

  const rows = [...numbers].sort((a, b) => a - b).map((number): CageGridRow => {
    const mine = own.get(number) ?? null;
    const theirs = other.get(number) ?? null;
    const write = writes.get(number) ?? null;
    const kg = !locked && write && write.kind !== "remove" ? write.kg : mine?.kg ?? null;
    const weighed = kg !== null || mine !== null;
    let note = "";
    if (weighed && theirs) note = kgGap(kg, theirs.kg);
    else if (reportMissing && weighed) note = `${them} chưa cân lồng này`;
    else if (reportMissing && theirs) note = `${me} chưa cân lồng này`;
    return { number, own: mine, other: theirs, kg, write, note, mismatched: note !== "" && wrong.has(number), mark: marks.get(number) ?? "" };
  });
  return highlightedFirst(rows, marks);
}
