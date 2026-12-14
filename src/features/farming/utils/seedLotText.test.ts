import type { SeedLot } from "@/features/farming/models/SeedLot";
import { describe, expect, it } from "vitest";

import { canNurse, seedLotEvents, seedLotKg } from "@/features/farming/utils/seedLotText";

const lot = {
  id: "l", receiptId: "r", receiptCode: "PN1", receivedAt: "2026-11-01T02:00:00Z", unitName: "mảnh", receivedQty: 100, state: "PartlySeeded", availableQty: 10, figuresEstimated: true,
  nurseryBatches: [{ id: "b", code: "UG1", statusId: 4002, quantityIn: 90, survivors: 80, startDate: "2026-11-02" }],
  seedings: [{ id: "s", cycleId: "c", raftCode: "B01", zoneCode: "V1", quantity: 60, seededAt: "2026-11-20T00:00:00+07:00" }],
  returns: [], issues: [{ id: "i", code: "XK1", kind: "Disposal", quantity: 1, issuedAt: "2026-11-01T20:00:00Z" }], cycles: [], harvestLots: [],
} as unknown as SeedLot;

describe("lô giống", () => {
  it("lịch sử xếp mới nhất trước, ngày không giờ tính theo giờ HTX", () => {
    expect(seedLotEvents(lot).map((e) => e.title)).toEqual(["Thả giống", "Xuất hủy", "Bắt đầu ươm", "Nhập lô giống"]);
    expect(seedLotEvents(lot)[2].detail).toBe("Đợt UG1: 90 mảnh, sống 80 mảnh");
  });
  it("chỉ lô còn giống trong kho mới đem ươm được", () => {
    expect(canNurse(lot)).toBe(true);
    expect(canNurse({ state: "PartlySeeded", availableQty: 0 })).toBe(false);
    expect(canNurse({ state: "Nursing", availableQty: 5 })).toBe(false);
  });
  it("số kg ước tính ghi rõ, số 0 thì bỏ", () => {
    expect(seedLotKg(lot, 12.5)).toBe("12,5 kg (ước tính)");
    expect(seedLotKg(lot, 0)).toBeNull();
  });
});
