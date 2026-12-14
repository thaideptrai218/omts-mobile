import { describe, expect, it } from "vitest";
import { completionError, lossText, nurseryDraftError, nurseryStatus, survivorsError } from "@/features/farming/utils/nurseryText";

const photo = new Blob(["x"]);
const draft = { seedLotId: "", quantity: "1.500", startDate: "2026-12-10", note: "", keepPhotos: [], photos: [photo] };
const opts = { most: 2000, needLot: false, today: "2026-12-11" };

describe("nurseryDraftError", () => {
  it("phiếu đủ thì hợp lệ", () => expect(nurseryDraftError(draft, opts)).toBe(""));
  it("không lấy quá tồn kho của lô", () => expect(nurseryDraftError({ ...draft, quantity: "2.001" }, opts)).toContain("tối đa 2.000"));
  it("chưa biết tồn kho thì để máy chủ kiểm", () => expect(nurseryDraftError({ ...draft, quantity: "999999" }, { ...opts, most: null })).toBe(""));
  it("từ chối số 0 và quá 2 số lẻ", () => {
    expect(nurseryDraftError({ ...draft, quantity: "0" }, opts)).toContain("lớn hơn 0");
    expect(nurseryDraftError({ ...draft, quantity: "1,234" }, opts)).toContain("2 chữ số");
  });
  it("kế hoạch không ghi lô thì phải chọn lô", () => expect(nurseryDraftError(draft, { ...opts, needLot: true })).toContain("lô giống"));
  it("không nhận ngày mai, cần ảnh", () => {
    expect(nurseryDraftError({ ...draft, startDate: "2026-12-12" }, opts)).toContain("sau hôm nay");
    expect(nurseryDraftError({ ...draft, photos: [] }, opts)).toContain("ảnh");
  });
});

describe("hoàn tất ươm", () => {
  const batch = { quantityIn: 1000, seeded: 200, startDate: "2026-12-01" };
  const done = { survivors: "900", completedOn: "2026-12-11", photos: [photo], planId: null, approvalReason: null };
  it("số sống sót từ số đã thả đến số vào ươm", () => {
    expect(survivorsError(batch, "900")).toBe("");
    expect(survivorsError(batch, "1.001")).toContain("từ 0 đến");
    expect(survivorsError(batch, "199")).toContain("đã thả");
    expect(survivorsError({ quantityIn: 1000, seeded: null }, "0")).toBe("");
  });
  it("ngày hoàn tất từ ngày bắt đầu tới hôm nay", () => {
    expect(completionError(batch, done, "2026-12-11")).toBe("");
    expect(completionError(batch, { ...done, completedOn: "2026-11-30" }, "2026-12-11")).toContain("Ngày hoàn tất");
    expect(completionError(batch, { ...done, photos: [] }, "2026-12-11")).toContain("ảnh");
  });
});

describe("chữ hiển thị", () => {
  it("đóng không mất mảnh nào là đã thả hết", () => {
    expect(nurseryStatus({ statusId: 4004, statusLabel: "Đã đóng", closeLossPieces: 0 }).text).toBe("Đã thả hết");
    expect(nurseryStatus({ statusId: 4004, statusLabel: "Đã đóng", closeLossPieces: 12 }).text).toBe("Đã đóng");
  });
  it("hao hụt kèm phần trăm", () => {
    expect(lossText(1500, 12.5)).toBe("1.500 mảnh (12,5%)");
    expect(lossText(null, null)).toBeNull();
  });
});
