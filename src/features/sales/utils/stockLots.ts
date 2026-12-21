import type { LotForSale } from "@/features/sales/models/InvoiceEditor";

/** Một lô đã cân còn kg bán được của sản phẩm trong yêu cầu mua (đã trừ phần giữ cho đơn khác). */
export type StockLot = { id: string; lotCode: string; harvestDate: string; freeKg: number };

export const stockLotsOf = (lots: LotForSale[], productId: string): StockLot[] =>
  lots.flatMap((lot) => {
    const freeKg = (lot.products ?? []).filter((p) => p.productId === productId).reduce((sum, p) => sum + (p.freeKg ?? p.remainingKg), 0);
    return freeKg > 0 ? [{ id: lot.id, lotCode: lot.lotCode, harvestDate: lot.harvestDate, freeKg }] : [];
  });

/** Các lô đã chọn đủ kg ước tính của yêu cầu. Không ước tính được thì để server kiểm tra. */
export const lotsCover = (chosen: StockLot[], neededKg: number | null): boolean =>
  chosen.length > 0 && (neededKg === null || chosen.reduce((sum, lot) => sum + lot.freeKg, 0) >= neededKg);
