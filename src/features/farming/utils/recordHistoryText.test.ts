import { describe, expect, it } from "vitest";
import { historyActionText, historyChangeTexts } from "@/features/farming/utils/recordHistoryText";

const change = (label: string, from: string | null, to: string | null, unit: string | null = null) => ({ field: label, label, from, to, unit });

describe("historyChangeTexts", () => {
  it("lần sửa hiện giá trị cũ và mới kèm đơn vị", () => {
    expect(historyChangeTexts([change("Số lồng", "4", "5", "lồng"), change("Ngày thu", "2026-12-01", "2026-12-02")]))
      .toEqual(["Số lồng: 4 lồng → 5 lồng", "Ngày thu: 01/12/2026 → 02/12/2026"]);
  });
  it("lần tạo mới chỉ hiện giá trị", () => {
    expect(historyChangeTexts([change("Mã lô", null, "LH01"), change("Ảnh", null, null)])).toEqual(["Mã lô: LH01"]);
  });
  it("không bao giờ hiện mã nội bộ", () => {
    expect(historyChangeTexts([change("Hóa đơn", null, "00000000-0000-4000-8000-000000000001")])).toEqual([]);
  });
});

describe("historyActionText", () => {
  it("chữ tiếng Anh thành Thay đổi", () => {
    expect(historyActionText("Frobnicated")).toBe("Thay đổi");
    expect(historyActionText("Chỉnh sửa")).toBe("Chỉnh sửa");
  });
});
