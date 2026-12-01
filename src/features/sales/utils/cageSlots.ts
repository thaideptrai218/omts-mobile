import type { CagePair, CompareCage, LotWeighingSheet, LotWeighingSheetResponse } from "@/features/sales/models/LotWeighing";

import { disputeFields } from "@/features/sales/utils/weighingDisputes";
import { num } from "@/utils/format";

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

/** Lồng trống thấp nhất trong 1 … `cageSlots` mà chưa có số nào trong `used`; null khi đã đủ. Giống cách server chọn khi không gửi `number`. */
export function nextSlot(cageSlots: number, used: Iterable<number>): number | null {
  const taken = new Set(used);
  for (let slot = 1; slot <= cageSlots; slot++) if (!taken.has(slot)) return slot;
  return null;
}

/** Số kg tính theo gam để so hai bên, tránh sai số của số thập phân (kg có tối đa 3 chữ số sau dấu phẩy). */
const grams = (kg: number) => Math.round(kg * 1000);

/** "lệch 1,5 kg" giữa số HTX và số thương lái; chuỗi rỗng khi khớp. */
export function kgGap(cooperative: number, trader: number): string {
  const diff = grams(cooperative) - grams(trader);
  return diff === 0 ? "" : `lệch ${num(Math.abs(diff) / 1000, "kg")}`;
}

/**
 * Ghép lồng HTX với lồng thương lái theo SỐ LỒNG (không theo thứ tự cân), cho các lồng 1 … max(cageSlots, số lồng lớn nhất đã có).
 * Chỉ dòng của lồng một bên chưa cân hoặc hai bên lệch kg mới có `note`; lồng cả hai bên chưa cân thì không báo gì.
 */
export function pairByNumber(cages: CompareCage[], traderCages: CompareCage[], cageSlots: number): CagePair[] {
  const ours = new Map(cages.map((c) => [c.number, c]));
  const theirs = new Map(traderCages.map((c) => [c.number, c]));
  const last = Math.max(cageSlots, ...ours.keys(), ...theirs.keys());
  const pairs: CagePair[] = [];
  for (let number = 1; number <= last; number++) {
    const cooperative = ours.get(number) ?? null;
    const trader = theirs.get(number) ?? null;
    let note = "";
    if (cooperative && !trader) note = "Thương lái chưa cân lồng này";
    else if (!cooperative && trader) note = "HTX chưa cân lồng này";
    else if (cooperative && trader) note = kgGap(cooperative.kg, trader.kg);
    pairs.push({ number, cooperative, trader, note });
  }
  return pairs;
}

/** Các lồng vừa cân xong gần nhất (mặc định 3) hiện dưới ô nhập: lồng cân sau cùng trước. */
export function lastWeighed<T extends { number: number; weighedAt: string }>(cages: T[], count = 3): T[] {
  return [...cages].sort((a, b) => Date.parse(b.weighedAt) - Date.parse(a.weighedAt) || b.number - a.number).slice(0, count);
}
