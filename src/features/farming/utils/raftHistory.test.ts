import { describe, expect, it } from "vitest";
import { harvestWindow, inDays } from "./raftHistory";

describe("khoảng ngày lịch sử bè", () => {
  it("đầu để trống thì không giới hạn", () => {
    expect(inDays("2026-12-01", { from: "", to: "" })).toBe(true);
    expect(inDays("2026-12-01", { from: "2026-12-02", to: "" })).toBe(false);
    expect(inDays("2026-12-01", { from: "", to: "2026-12-01" })).toBe(true);
  });

  it("thu hẹp theo chu kỳ đã chọn, chu kỳ đang nuôi không có ngày cuối", () => {
    const closed = { startDate: "2026-03-01", closeDate: "2026-09-30" };
    expect(harvestWindow({ from: "", to: "" }, closed)).toEqual({ from: "2026-03-01", to: "2026-09-30", empty: false });
    expect(harvestWindow({ from: "2026-05-01", to: "2026-12-31" }, closed)).toEqual({ from: "2026-05-01", to: "2026-09-30", empty: false });
    expect(harvestWindow({ from: "", to: "2026-11-30" }, { startDate: "2026-10-01", closeDate: null })).toEqual({ from: "2026-10-01", to: "2026-11-30", empty: false });
  });

  it("khoảng đã chọn nằm ngoài chu kỳ thì không hỏi máy chủ", () => {
    expect(harvestWindow({ from: "2026-10-01", to: "" }, { startDate: "2026-03-01", closeDate: "2026-09-30" }).empty).toBe(true);
  });
});
