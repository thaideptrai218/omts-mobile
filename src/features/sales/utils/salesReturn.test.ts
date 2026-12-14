import type { MyPermissions } from "@/features/auth/models/Permissions";
import type { SalesReturnPreview, SalesReturnPreviewLine } from "@/features/sales/models/SalesReturn";
import { describe, expect, it } from "vitest";

import { CLAIM_STATUS } from "@/features/claims/utils/claimText";
import { confirmNegativeRemainingRequest, hasSalesReturnPermission, invoiceAllowsSalesReturn, returnNeedsReload, salesReturnClaim, salesReturnLines, salesReturnRefund, thrownAwayLotQuestion } from "@/features/sales/utils/salesReturn";
import { ApiError } from "@/services/errors";
import { errorText } from "@/utils/errorText";

const staff = (actions: string[]): MyPermissions => ({
  accountId: "nhan-vien", subjectType: "Staff", isCooperativeOwner: false, grants: [],
  functions: [{ function: "SALES_RETURNS", name: "Phiếu trả hàng", allZones: false, zoneIds: ["vung-1"], actions }],
});

const line: SalesReturnPreviewLine = {
  invoiceLineId: "dong-1", lineNumber: 1, productName: "Hàu", harvestLotId: "lo-1", lotCode: "L01", lotStatusId: 1, lotStatus: "Đang bán", kg: 5, unitPrice: 20000, amount: 100000,
};

const preview: SalesReturnPreview = {
  invoiceId: "hoa-don", invoiceCode: "HD01", rowVersion: "phien-ban-1", requiresCustomer: false, customer: { id: "khach", name: "Khách mua" },
  lines: [line, { ...line, invoiceLineId: "dong-2", lineNumber: 2 }], value: 200000, customerDebt: 100000, debtAfter: 0,
  owedBackAfter: 0, debtPart: 100000, refundPart: 100000, ownerMustAgree: false, defaultOutcome: "ThrownAway",
};

describe("CLAIM-03: lập và xem phiếu trả hàng bán", () => {
  it("phân biệt quyền xem và lập phiếu, đồng thời tôn trọng thao tác backend cho phép trên hóa đơn", () => {
    const offered = { allowedActions: ["CreateReturn"] };
    expect(hasSalesReturnPermission(staff(["Create"]), "View")).toBe(false);
    expect(hasSalesReturnPermission(staff(["View"]), "View")).toBe(true);
    expect(hasSalesReturnPermission(staff(["View"]), "View", "vung-1")).toBe(true);
    expect(hasSalesReturnPermission(staff(["View"]), "View", "vung-2")).toBe(false);
    expect(invoiceAllowsSalesReturn(staff(["View"]), offered)).toBe(false);
    expect(invoiceAllowsSalesReturn(staff(["Create"]), {})).toBe(false);
    expect(invoiceAllowsSalesReturn(staff(["Create"]), offered)).toBe(true);
    expect(invoiceAllowsSalesReturn({ ...staff([]), isCooperativeOwner: true }, offered)).toBe(true);
    expect(invoiceAllowsSalesReturn(null, offered)).toBe(false);
  });

  it("gửi đầy đủ dòng của hóa đơn với lựa chọn riêng và giá trị mặc định của preview", () => {
    expect(salesReturnLines(preview, { "dong-2": "BackForSale", "dong-x": "BackForSale" })).toEqual([
      { invoiceLineId: "dong-1", outcome: "ThrownAway" },
      { invoiceLineId: "dong-2", outcome: "BackForSale" },
    ]);
  });

  it("chỉ gắn khiếu nại đã thống nhất trả hàng nếu chọn được một phiếu duy nhất", () => {
    const claim = { id: "khieu-nai", code: "KN01", statusId: CLAIM_STATUS.accepted, offer: "ReturnAllGoods" } as const;
    expect(salesReturnClaim({ ...preview, qualityClaims: [claim, { ...claim, id: "dang-cho", statusId: CLAIM_STATUS.awaiting }] })).toEqual(claim);
    expect(salesReturnClaim({ ...preview, qualityClaims: [claim, { ...claim, id: "khieu-nai-khac" }] })).toBeUndefined();
    expect(salesReturnClaim({ ...preview, qualityClaims: [{ ...claim, offer: "PriceCutWholeInvoice" }] })).toBeUndefined();
  });

  it("chỉ gửi thông tin hoàn tiền khi có tiền cần trả và đã chọn cách trả", () => {
    expect(salesReturnRefund(0, "OtherTransfer", "  GD01  ")).toBeUndefined();
    expect(salesReturnRefund(null, "Cash", "")).toBeUndefined();
    expect(salesReturnRefund(5000, "", "")).toBeUndefined();
    expect(salesReturnRefund(5000, "Cash", "GD01")).toEqual({ method: "Cash" });
    expect(salesReturnRefund(5000, "OtherTransfer", "  GD01  ")).toEqual({ method: "OtherTransfer", bankReference: "GD01" });
    expect(salesReturnRefund(5000, "OtherTransfer", "  ")).toEqual({ method: "OtherTransfer" });
  });

  it("đọc câu hỏi MSG-HARVEST-02 dùng chung với luồng khiếu nại", () => {
    const question = { harvestLotId: "lo-1", lotCode: "L01", discardedKg: 3, remainingKg: 5 };
    const details = { confirmationField: "thrownAwayLots", ...question };
    expect(thrownAwayLotQuestion(new ApiError(409, "MSG-HARVEST-02", "Question", details))).toEqual(question);
    expect(thrownAwayLotQuestion(new ApiError(400, "MSG-HARVEST-02", "Invalid", details))).toBeNull();
    expect(errorText(new ApiError(409, "MSG-HARVEST-02", "Question", details))).toContain("lô L01");
  });
});

describe("CLAIM-03.3: hủy phiếu trả hàng bán", () => {
  const body = { reason: "Lập nhầm phiếu", rowVersion: "phien-ban-2" };

  it("giữ lý do và phiên bản khi xác nhận tồn âm, không hỏi lặp lại", () => {
    const warning = new ApiError(409, "MSG-CLAIM-06", "Negative stock", { lots: [{ lotCode: "L01", remainingKg: -1.5 }] });
    expect(confirmNegativeRemainingRequest(warning, body)).toEqual({ ...body, confirmNegativeRemaining: true });
    expect(confirmNegativeRemainingRequest(warning, { ...body, confirmNegativeRemaining: true })).toBeNull();
    expect(confirmNegativeRemainingRequest(new ApiError(400, "MSG-CLAIM-06", "Invalid"), body)).toBeNull();
    expect(errorText(warning)).toContain("L01 (-1,5 kg)");
  });

  it("tải lại khi dữ liệu cũ hoặc phiếu đã hủy, kể cả mã lỗi tương thích", () => {
    expect(returnNeedsReload(new ApiError(409, "MSG06", "Concurrency"))).toBe(true);
    for (const code of ["MSG-GEN-09", "MSG61"]) {
      const cancelled = new ApiError(409, code, "Sales return TH01 is Cancelled and cannot be used for this action.");
      expect(returnNeedsReload(cancelled)).toBe(true);
      expect(errorText(cancelled)).toBe("Phiếu trả hàng này đã được hủy.");
      expect(confirmNegativeRemainingRequest(cancelled, body)).toBeNull();
    }
    expect(returnNeedsReload(new ApiError(409, "MSG-CLAIM-06", "Negative stock"))).toBe(false);
  });
});
