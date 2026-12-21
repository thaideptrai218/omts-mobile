import { describe, expect, it } from "vitest";
import type { LotForSale } from "@/features/sales/models/InvoiceEditor";
import { lotsCover, stockLotsOf } from "./stockLots";

const lot = (id: string, productId: string, remainingKg: number, freeKg?: number): LotForSale => ({
  id, lotCode: id, raftCode: "B01", zoneName: "Vân Đồn", harvestDate: "2026-12-22", remainingKg, products: [{ productId, productName: "Hàu", remainingKg, freeKg }],
});

describe("lô còn dư để nhận đơn", () => {
  it("chỉ lấy lô còn kg chưa giữ cho đơn khác của đúng sản phẩm", () => {
    expect(stockLotsOf([lot("A", "p", 500, 300), lot("B", "p", 500, 0), lot("C", "khac", 500, 500)], "p").map((l) => [l.id, l.freeKg])).toEqual([["A", 300]]);
  });
  it("đủ khi tổng kg các lô đã chọn không ít hơn số kg cần", () => {
    const lots = stockLotsOf([lot("A", "p", 1200), lot("B", "p", 1000)], "p");
    expect(lotsCover(lots, 2200)).toBe(true);
    expect(lotsCover(lots.slice(0, 1), 2200)).toBe(false);
    expect(lotsCover([], null)).toBe(false);
  });
});
