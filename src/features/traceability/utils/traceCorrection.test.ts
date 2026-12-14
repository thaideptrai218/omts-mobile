import type { CultivationLogView } from "@/features/farming/models/CultivationLog";
import type { HarvestLot } from "@/features/farming/models/HarvestLot";
import { describe, expect, it } from "vitest";

import {
  correctionValueText, logChanges, lotCorrectionBody, previewChanges, seedingCorrectionBody, seedingCorrectionDraft, seedingCorrectionError,
} from "@/features/traceability/utils/traceCorrection";

const log = { visitDate: "2026-11-01", logType: "INSPECTION", notes: "Tốt", photos: [{ key: "a", sortOrder: 1, url: "" }] } as CultivationLogView;

describe("xem trước bản sửa", () => {
  it("chỉ nêu các trường máy chủ báo đổi", () => {
    expect(previewChanges({
      before: { seedingDate: "2026-11-01", lanes: [1, 2], quantity: 1500 }, after: { seedingDate: "2026-11-03", lanes: [], quantity: 1500 },
      changedFields: ["seedingDate", "lanes"], affectedLots: [], affectedPublishedLotCodes: [], needsOwnerApproval: true, rowVersion: "v",
    })).toEqual([{ label: "Ngày thả giống", before: "01/11/2026", after: "03/11/2026" }, { label: "Luống", before: "1, 2", after: "Không có" }]);
  });
  it("ảnh đếm theo số, số viết kiểu Việt", () => {
    expect(correctionValueText("photos", ["a", "b"])).toBe("2 ảnh");
    expect(correctionValueText("estimatedKg", 1200.5)).toBe("1.200,5");
    expect(correctionValueText("seedLot", null)).toBe("Không có");
  });
});

describe("nhật ký nuôi", () => {
  it("không đổi gì thì không có dòng nào", () => {
    expect(logChanges(log, { visitDate: "2026-11-01", logType: "INSPECTION", notes: " Tốt ", keepPhotos: log.photos, newPhotos: [] })).toEqual([]);
  });
  it("nêu từng mục đổi", () => {
    expect(logChanges(log, { visitDate: "2026-11-02", logType: "CLEANING", notes: "", keepPhotos: [], newPhotos: [new Blob(["x"])] }).map((c) => `${c.label}: ${c.before} > ${c.after}`)).toEqual([
      "Ngày đi bè: 01/11/2026 > 02/11/2026", "Loại việc: Kiểm tra > Vệ sinh bè, lồng", "Ghi chú: Tốt > Không có", "Ảnh: 1 ảnh > 1 ảnh (1 ảnh mới)",
    ]);
  });
});

describe("thân yêu cầu", () => {
  const draft = seedingCorrectionDraft({ id: "s", seedingDate: "2026-11-01", seedLot: { id: "lot" } as never, quantity: 1500.5, laneNumbers: [1], lotCodes: [], rowVersion: "v" });
  it("phiên thả giống phải đủ mục và lý do", () => {
    expect(seedingCorrectionError(draft)).toBe("Nhập lý do sửa.");
    expect(seedingCorrectionError({ ...draft, lanes: [] })).toBe("Chọn ít nhất một luống.");
    expect(seedingCorrectionBody({ ...draft, reason: " Ghi nhầm " })).toEqual({ seedingDate: "2026-11-01", seedLotId: "lot", laneNumbers: [1], quantity: 1500.5, reason: "Ghi nhầm" });
  });
  it("lô thu hoạch giữ nguyên số lồng, kg chỉ gửi khi còn sửa được", () => {
    const lot = { cageCount: 4, weighedKg: null, productLines: [] } as unknown as HarvestLot;
    const edit = { lanes: [1], finished: [1, 2], keepPhotos: ["a"], photos: [], estimatedKg: "120,5" };
    expect(lotCorrectionBody(lot, edit, "Nhầm")).toEqual({ laneNumbers: [1], finishedLaneNumbers: [1], cageCount: 4, estimatedKg: 120.5, keepPhotoKeys: ["a"], reason: "Nhầm" });
    expect(lotCorrectionBody({ ...lot, weighedKg: 100 } as HarvestLot, edit, "Nhầm").estimatedKg).toBeNull();
  });
});
