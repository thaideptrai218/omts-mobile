import { describe, expect, it } from "vitest";

import { logMeta, logTitle, logTypeText } from "@/features/farming/utils/cultivationLogText";

describe("nhật ký nuôi trong danh sách", () => {
  it("nêu loại việc, ghi chú và người ghi", () => {
    expect(logMeta({ logType: "CLEANING", notes: " Nước\ntrong ", recordedByName: "An" })).toBe("Vệ sinh bè, lồng · Nước trong · An ghi");
    expect(logMeta({ logType: "OTHER", notes: null, recordedByName: null })).toBe("Khác");
  });
  it("ghi chú dài thì cắt bớt", () => {
    expect(logMeta({ logType: "INSPECTION", notes: "a".repeat(200), recordedByName: null })).toBe(`Kiểm tra · ${"a".repeat(80)}…`);
  });
  it("loại lạ coi là việc khác", () => {
    expect(logTypeText("NEW" as never)).toBe("Khác");
    expect(logTitle({ raftCode: "B01", visitDate: "2026-12-05" })).toBe("Bè B01 · 05/12/2026");
  });
});
