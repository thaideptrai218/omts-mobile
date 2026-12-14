import type { HarvestLot } from "@/features/farming/models/HarvestLot";
import type { DisposalDraft, OysterDisposal } from "@/features/farming/models/OysterDisposal";
import { describe, expect, it } from "vitest";

import { DISPOSAL_STATUS, disposalBody, disposalDraft, disposalError, disposalTotal, linesOfLot } from "@/features/farming/utils/oysterDisposal";

const lot = {
  id: "lot", lotCode: "LO1",
  productStocks: [{ productId: "a", productName: "Hàu sữa", remainingKg: 12.5 }, { productId: "b", productName: "Hàu to", remainingKg: 0 }],
} as HarvestLot;
const disposal = {
  id: "d", statusId: DISPOSAL_STATUS.completed, zoneId: "z", reason: "Hư", notes: null,
  lines: [{ productId: "a", productName: "Hàu sữa", harvestLotId: "lot", lotCode: "LO1", kg: 3.125, note: null }],
} as OysterDisposal;
const draft = (patch: Partial<DisposalDraft> = {}): DisposalDraft => ({ zoneId: "z", disposedAt: "", reason: "Hư hỏng", notes: "", lines: [{ ...linesOfLot(lot)[0], kg: "2,5" }], ...patch });

describe("dòng của phiếu xuất hủy", () => {
  it("chỉ lấy sản phẩm lô còn hàng và chưa có dòng", () => {
    expect(linesOfLot(lot).map((l) => [l.productId, l.availableKg])).toEqual([["a", 12.5]]);
    expect(linesOfLot(lot, linesOfLot(lot))).toEqual([]);
  });
  it("sửa phiếu đã hoàn thành được dùng lại số kg đang giữ, bản chép thì không", () => {
    expect(disposalDraft(disposal, [lot], false).lines[0]).toMatchObject({ kg: "3,125", availableKg: 15.625 });
    expect(disposalDraft(disposal, [lot], true).lines[0].availableKg).toBe(12.5);
    expect(disposalDraft(disposal, [], false).lines[0].availableKg).toBeNull();
  });
});

describe("kiểm tra phiếu", () => {
  it("phiếu tạm chỉ cần vùng và số kg đúng", () => {
    expect(disposalError(draft({ reason: "", lines: [] }), false)).toBe("");
    expect(disposalError(draft({ zoneId: "" }), false)).toBe("Chọn vùng nuôi.");
    expect(disposalError(draft({ lines: linesOfLot(lot) }), false)).toContain("nhập số kg lớn hơn 0");
  });
  it("hoàn thành phải có dòng, lý do và không quá số kg còn", () => {
    expect(disposalError(draft(), true)).toBe("");
    expect(disposalError(draft({ reason: " " }), true)).toBe("Nhập lý do xuất hủy.");
    expect(disposalError(draft({ lines: [] }), true)).toContain("Thêm ít nhất một lô");
    expect(disposalError(draft({ lines: [{ ...linesOfLot(lot)[0], kg: "13" }] }), true)).toContain("lô chỉ còn 12,5 kg");
  });
  it("gửi số kg dạng số, ô trống là null", () => {
    expect(disposalTotal(draft())).toBe(2.5);
    expect(disposalBody(draft({ disposedAt: "2026-12-10T08:30" }), true, "v")).toEqual({
      code: null, disposedAt: "2026-12-10T08:30:00+07:00", zoneId: "z", reason: "Hư hỏng", notes: null, complete: true, rowVersion: "v",
      lines: [{ productId: "a", harvestLotId: "lot", kg: 2.5, note: null }],
    });
  });
});
