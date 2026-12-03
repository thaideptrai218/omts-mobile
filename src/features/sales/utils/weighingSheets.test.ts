import type { LotWeighingSummary, WeighingLotRow, WeighingSheetRow, WeighingSheetView } from "@/features/sales/models/LotWeighing";
import { describe, expect, it } from "vitest";

import {
  askedCages, canDeleteSheet, canStartFreeSheet, FREE_SHEET, lotCagesText, lotState, lotWeighedCages, moveTargets, sheetCustomer, sheetSlots, sheetState,
} from "@/features/sales/utils/weighingSheets";

const row = (sheetId: string, patch: Partial<WeighingSheetRow> = {}): WeighingSheetRow => ({
  sheetId, number: 1, code: `L-01-${sheetId}`, salesOrderId: "o1", orderCode: "DH000001", customerCode: "KH1", customerName: "Anh Tư", cageCount: 0, cagesKg: 0, traderCageCount: 0,
  weighedKg: null, weighedAt: null, needsCompleting: false, completed: false, agreed: false, needsAgreement: true, invoiced: false, stage: "Weighing", rowVersion: "v", orderKg: 500,
  weighedByName: null, ...patch,
});
const free = (sheetId: string, patch: Partial<WeighingSheetRow> = {}) =>
  row(sheetId, { salesOrderId: null, orderCode: null, customerCode: null, customerName: null, needsAgreement: false, stage: null, orderKg: null, ...patch });

const lot = (sheets: WeighingSheetRow[], patch: Partial<LotWeighingSummary> = {}): LotWeighingSummary => ({
  lotId: "lot-1", lotCode: "L-01", statusId: 2904, status: "Awaiting weighing", harvestedCages: 20, weighedCages: sheets.reduce((n, s) => n + s.cageCount, 0), cagesDifference: 0, cagesKg: 0,
  weighedKg: null, canCreateOrderSheet: true, canWeigh: true, sheets, ...patch,
});

/** Phiếu của lô 20 lồng, ước 1000 kg: 50 kg một lồng. */
const view = (patch: Partial<WeighingSheetView> = {}) =>
  ({ sheetId: "P1", salesOrderId: "o1", orderKg: 500, harvestedCages: 20, estimatedKg: 1000, cages: [], traderCages: [], disputes: [], completed: false, canChangeOrder: true, canMoveCages: true, ...patch }) as WeighingSheetView;

describe("the rows a sheet opens", () => {
  it("opens the cages the order asks for, a part of a cage counting as one more", () => {
    expect(sheetSlots(view(), lot([row("P1")]))).toBe(10);
    expect(sheetSlots(view({ orderKg: 501 }), lot([row("P1")]))).toBe(11);
    expect(askedCages(view({ orderKg: 501 }))).toBe(11);
  });

  it("never opens more than the lot harvested", () => {
    expect(sheetSlots(view({ orderKg: 5000 }), lot([row("P1")]))).toBe(20);
  });

  it("opens for the sheet of no order what the other sheets leave of the lot", () => {
    const sheets = [row("P1"), row("P2", { orderKg: 200, cageCount: 6 }), free("P3")];
    // P1 cần 10 lồng, P2 cần 4 lồng nhưng đã cân 6: còn 4 lồng.
    expect(sheetSlots(view({ sheetId: "P3", salesOrderId: null, orderKg: null }), lot(sheets))).toBe(4);
    expect(sheetSlots(view({ sheetId: "P3", salesOrderId: null, orderKg: null }), lot([free("P3")]))).toBe(20);
    expect(sheetSlots(view({ sheetId: "P3", salesOrderId: null, orderKg: null }), lot([row("P1", { orderKg: 9000 }), free("P3")]))).toBe(0);
  });

  it("rounds an older lot counted with half a cage up, and opens the whole lot when the order says nothing", () => {
    expect(sheetSlots(view({ orderKg: null, harvestedCages: 12.5, estimatedKg: 600 }), null)).toBe(13);
    expect(sheetSlots(view({ orderKg: 500, harvestedCages: 12, estimatedKg: 0 }), null)).toBe(12);
  });
});

describe("the cages of a lot over its sheets", () => {
  it("counts the open sheet from the screen and the other sheets from the list", () => {
    const data = lot([row("P1", { cageCount: 8 }), free("P2", { cageCount: 5 })]);
    expect(lotWeighedCages(data, "P1", 10)).toBe(15);
    expect(lotWeighedCages(data, "unknown", 0)).toBe(13);
  });

  it("says how many cages are left", () => {
    expect(lotCagesText(20, 17)).toBe("Thu 20 lồng · đã cân 17 lồng · còn 3 lồng chưa cân");
    expect(lotCagesText(20, 20)).toBe("Thu 20 lồng · đã cân 20 lồng · đã cân đủ");
    expect(lotCagesText(20, 21)).toBe("Thu 20 lồng · đã cân 21 lồng · thừa 1 lồng");
  });

  it("offers the sheet of no order while cages are left and no such sheet is open", () => {
    expect(canStartFreeSheet(lot([row("P1", { cageCount: 8 })]))).toBe(true);
    expect(canStartFreeSheet(lot([row("P1", { cageCount: 20 })]))).toBe(false);
    expect(canStartFreeSheet(lot([row("P1"), free("P2")]))).toBe(false);
    expect(canStartFreeSheet(lot([row("P1"), free("P2", { invoiced: true })]))).toBe(true);
    expect(canStartFreeSheet(lot([row("P1")], { canWeigh: false }))).toBe(false);
  });
});

describe("who a sheet is for and where it stands", () => {
  it("names the customer, a walk-in buyer, or no order", () => {
    expect(sheetCustomer(row("P1"))).toBe("Anh Tư");
    expect(sheetCustomer(row("P1", { customerName: null }))).toBe("Khách lẻ");
    expect(sheetCustomer(free("P2"))).toBe(FREE_SHEET);
  });

  it("puts what the cooperative must do first", () => {
    const text = (patch: Partial<WeighingSheetRow>) => sheetState(row("P1", patch)).text;
    expect(text({})).toBe("Chưa cân");
    expect(text({ cageCount: 2, needsCompleting: true })).toBe("Đang cân");
    expect(text({ cageCount: 2, completed: true, stage: "AwaitingTrader" })).toBe("Chờ thương lái đồng ý");
    expect(text({ completed: true, stage: "AwaitingCooperative" })).toBe("Bị báo sai, cần trả lời");
    expect(text({ completed: true, needsCompleting: true })).toBe("Cần hoàn tất lại");
    expect(text({ completed: true, agreed: true, needsAgreement: false, stage: "Agreed" })).toBe("Thương lái đã đồng ý");
    expect(text({ completed: true, agreed: true, invoiced: true })).toBe("Đã có hóa đơn");
    expect(sheetState(free("P2", { completed: true })).text).toBe("Đã hoàn tất");
    // Server có cờ chốt: đồng ý xong còn chờ Chủ HTX chốt; phiếu đã chốt thì hết việc, kể cả chốt hộ khi đang bị báo sai.
    expect(text({ completed: true, agreed: true, stage: "Agreed", closed: false })).toBe("Thương lái đã đồng ý, chờ bạn chốt");
    expect(text({ completed: true, agreed: true, stage: "Agreed", closure: null })).toBe("Thương lái đã đồng ý, chờ bạn chốt");
    expect(text({ completed: true, agreed: true, stage: "Agreed", closed: true })).toBe("Đã chốt");
    expect(text({ completed: true, stage: "AwaitingCooperative", closure: { closedAt: "2026-12-03T10:00:00+07:00", onBehalfReason: "hết pin" } })).toBe("Đã chốt hộ");
    expect(text({ completed: true, agreed: true, closed: true, invoiced: true })).toBe("Đã có hóa đơn");
    expect(sheetState(free("P2", { completed: true, closed: false })).text).toBe("Đã hoàn tất");
  });

  it("does not call a lot weighed while one of its sheets is not", () => {
    const state = (patch: Partial<WeighingLotRow>) =>
      lotState({ weighedAt: "2026-12-03T08:00:00+07:00", weighingStage: null, sheetCount: 1, completedSheetCount: 1, statusId: 2901, status: "Open", ...patch } as WeighingLotRow).text;
    expect(state({ weighedAt: null, completedSheetCount: 0 })).toBe("Chờ cân");
    expect(state({ sheetCount: 2 })).toBe("Xong 1/2 phiếu cân");
    expect(state({ completedSheetCount: 0 })).toBe("Có lồng sửa, chưa hoàn tất lại");
    expect(state({ sheetCount: 2, weighingStage: "AwaitingCooperative" })).toBe("Bị báo sai, cần trả lời");
    expect(state({ weighingStage: "AwaitingTrader" })).toBe("Chờ thương lái đồng ý");
    expect(state({ weighingStage: "Agreed" })).toBe("Thương lái đã đồng ý");
    expect(state({})).toBe("Đang bán");
  });
});

describe("moving a cage and deleting a sheet", () => {
  const data = lot([row("P1"), row("P2", { completed: true }), free("P3"), free("P4", { invoiced: true })]);

  it("offers the sheets that take a cage; a completed one only for the Owner", () => {
    expect(moveTargets(view(), data, true).map((s) => s.sheetId)).toEqual(["P2", "P3"]);
    expect(moveTargets(view(), data, false).map((s) => s.sheetId)).toEqual(["P3"]);
    expect(moveTargets(view({ canMoveCages: false }), data, true)).toEqual([]);
    expect(moveTargets(view(), lot([row("P1"), row("P2", { closed: true }), free("P3")]), true).map((s) => s.sheetId)).toEqual(["P3"]);
  });

  it("deletes only a sheet nothing was weighed on, when the lot keeps another", () => {
    expect(canDeleteSheet(view(), data)).toBe(true);
    expect(canDeleteSheet(view(), lot([row("P1")]))).toBe(false);
    expect(canDeleteSheet(view({ canChangeOrder: false }), data)).toBe(false);
    expect(canDeleteSheet(view({ completed: true }), data)).toBe(false);
    expect(canDeleteSheet(view({ cages: [{ id: "c", number: 1, productId: null, kg: 1, weighedAt: "" }] }), data)).toBe(false);
    expect(canDeleteSheet(view({ traderCages: [{ id: "t", number: 1, kg: 1, weighedAt: "" }] }), data)).toBe(false);
  });
});
