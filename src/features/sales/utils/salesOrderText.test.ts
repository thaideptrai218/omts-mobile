import { describe, expect, it } from "vitest";

import { cancelOrderNotes, lineQuantityText, orderedText, orderProgressText, progressText } from "@/features/sales/utils/salesOrderText";

describe("what was ordered, in cages", () => {
  it("shows the cages of an order kept as kg, with its estimated kg", () => {
    expect(lineQuantityText({ quantity: 200, unitName: "kg", factor: 1, kgPerCage: 10 })).toBe("20 lồng (khoảng 200 kg)");
    expect(lineQuantityText({ quantity: 20, unitName: "Lồng", factor: 10, kgPerCage: 10 })).toBe("20 lồng (khoảng 200 kg)");
    expect(orderedText({ unitName: "kg", ordered: 200, delivered: 0, orderedCages: 20 })).toBe("20 lồng (khoảng 200 kg)");
  });

  it("says the cages are estimated when the kg are no whole cages", () => {
    expect(lineQuantityText({ quantity: 100, unitName: "kg", factor: 1, kgPerCage: 15 })).toBe("100 kg (khoảng 6,67 lồng)");
  });

  it("keeps the unit of the line when the kg of a cage is not known", () => {
    expect(lineQuantityText({ quantity: 100, unitName: "kg", factor: 1, kgPerCage: null })).toBe("100 kg");
    expect(lineQuantityText({ quantity: 5, unitName: "Thùng", factor: 5, kgPerCage: 10 })).toBe("5 Thùng");
    expect(orderedText({ unitName: "kg", ordered: 100, delivered: 0 })).toBe("100 kg");
  });

  it("shows the cages ordered next to the kg delivered", () => {
    expect(progressText([{ unitName: "kg", ordered: 200, delivered: 50, orderedCages: 20 }])).toBe("Đặt 20 lồng · đã giao 50/200 kg");
    expect(progressText([{ unitName: "Lồng", ordered: 5, delivered: 2, orderedCages: 5 }])).toBe("Đã giao 2/5 Lồng");
    expect(progressText([{ unitName: "kg", ordered: 200, delivered: 50 }])).toBe("Đã giao 50/200 kg");
    expect(progressText([])).toBe("");
  });

  it("works the cages out from the lines when the server does not send them", () => {
    const progress = [{ unitName: "kg", ordered: 200, delivered: 0 }];
    const line = { quantity: 200, unitName: "kg", factor: 1, kgPerCage: 10 };
    expect(orderProgressText({ progress, lines: [line] })).toBe("Đặt 20 lồng · đã giao 0/200 kg");
    expect(orderProgressText({ progress, lines: [{ ...line, kgPerCage: null }] })).toBe("Đã giao 0/200 kg");
  });
});

describe("what to know before cancelling an order", () => {
  const order = { advanceLeft: 0, harvestPlans: [], purchaseRequest: null };

  it("only says where the order goes when nothing hangs on it", () => {
    expect(cancelOrderNotes(order)).toBe("Đơn chuyển sang mục Đã hủy và không mở lại được.");
  });

  it("names what the server does not cancel with the order, and the advance kept", () => {
    const text = cancelOrderNotes({
      advanceLeft: 500000,
      harvestPlans: [{ id: "1", code: "KHT000009", statusId: 4201 }, { id: "2", code: "KHT000008", statusId: 4205 }],
      purchaseRequest: { id: "3", statusId: 1 },
    });
    expect(text).toContain("Kế hoạch thu hoạch KHT000009 không tự hủy theo.");
    expect(text).toContain("Yêu cầu mua của thương lái không tự hủy theo.");
    expect(text).toContain("500.000");
    expect(text).not.toContain("KHT000008");
  });
});
