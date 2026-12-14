import type { HarvestLot } from "@/features/farming/models/HarvestLot";
import type { RaftHarvestLane } from "@/features/farming/models/HarvestPlan";
import { describe, expect, it } from "vitest";

import {
  closeError, correctionError, correctionLanes, finishRefusals, invoiceableOrders, lanesToFinish, lotCorrection, refusalText, seedLotText,
} from "@/features/farming/utils/harvestLotText";
import { ApiError } from "@/services/errors";

const lot = (patch: Partial<HarvestLot> = {}) => ({
  laneNumbers: [1, 2], finishedLaneNumbers: [1], photos: [{ key: "a", sortOrder: 1, url: "/a" }], estimatedKg: 120.5, weighedKg: null, productLines: [], references: null, ...patch,
}) as unknown as HarvestLot;

const lane = (laneNumber: number, patch: Partial<RaftHarvestLane> = {}) => ({
  id: String(laneNumber), laneNumber, state: "BeingHarvested", canHarvest: true, canFinish: true, isDamaged: false, isOutOfService: false, ...patch,
}) as RaftHarvestLane;

describe("đóng lô", () => {
  it("nhận 0 và tối đa 2 số lẻ", () => {
    expect(closeError({ leftover: "0", reason: "Unsold", approvalReason: null })).toBe("");
    expect(closeError({ leftover: "12,25", reason: "Unsold", approvalReason: null })).toBe("");
  });
  it("báo lỗi khi trống, âm hoặc quá 2 số lẻ", () => {
    for (const leftover of ["", "-1", "1,234"]) expect(closeError({ leftover, reason: "Unsold", approvalReason: null })).not.toBe("");
  });
});

describe("sửa lô", () => {
  it("chọn được luống của lô và luống còn thu được của bè", () => {
    expect(correctionLanes(lot(), [lane(3), lane(4, { canHarvest: false })])).toEqual([1, 2, 3]);
  });
  it("chưa đổi gì thì không lưu", () => {
    expect(correctionError(lot(), lotCorrection(lot()))).toMatch(/Chưa có thay đổi/);
    expect(correctionError(lot(), { ...lotCorrection(lot()), finished: [1, 2] })).toBe("");
  });
  it("phải còn ít nhất một luống và tối đa 3 ảnh", () => {
    expect(correctionError(lot(), { ...lotCorrection(lot()), lanes: [], finished: [] })).toMatch(/ít nhất một luống/);
    expect(correctionError(lot(), { ...lotCorrection(lot()), photos: [new Blob(), new Blob(), new Blob()] })).toMatch(/Tối đa 3 ảnh/);
  });
});

describe("hoàn tất thu hoạch bè", () => {
  it("chỉ lấy luống đang thu, không hỏng, được phép", () => {
    expect(lanesToFinish([lane(1), lane(2, { isDamaged: true }), lane(3, { canFinish: false }), lane(4, { state: "Growing" })])).toEqual([1]);
  });
  it("đọc các luống bị từ chối", () => {
    const error = new ApiError(409, "MSG61", "x", { lanes: [{ laneNumber: 2, reasonCode: "NotBeingHarvested", message: "" }, { laneNumber: 5, reasonCode: "Other", message: "" }] });
    expect(refusalText(finishRefusals(error) ?? [])).toBe("luống 2 chưa có lô thu hoạch nào ghi nhận; luống 5 chưa hoàn tất được lúc này");
    expect(finishRefusals(new Error("x"))).toBeNull();
  });
});

describe("giấy tờ của lô", () => {
  const references = {
    seedLots: [
      { receiptId: "1", receiptCode: "PN1", lineNumber: 1, seedLotCode: "L1", itemName: null },
      { receiptId: "1", receiptCode: "PN1", lineNumber: 1, seedLotCode: "L1", itemName: null },
      { receiptId: "2", receiptCode: "PN2", lineNumber: 1, seedLotCode: null, itemName: null },
    ],
    nurseryBatch: null, closedByInvoice: null, salesOrders: [{ id: "a", code: "DH1", statusId: 4402 }, { id: "b", code: "DH2", statusId: 4403 }, { id: "c", code: "DH3" }],
  };
  it("gộp lô giống trùng", () => expect(seedLotText(lot({ references }))).toBe("L1, PN2"));
  it("chỉ lập hóa đơn cho đơn còn mở", () => expect(invoiceableOrders(lot({ references }), [4401, 4402]).map((o) => o.code)).toEqual(["DH1", "DH3"]));
});
