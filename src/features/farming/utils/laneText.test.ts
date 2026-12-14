import { describe, expect, it } from "vitest";

import { laneActionError, laneActions, laneLabel, progressChangeText, progressError } from "@/features/farming/utils/laneText";

const lane = { statusId: 2001, state: "Growing" as const, isDamaged: false, isOutOfService: false };
const stock = [{ id: "a", code: "VT1", name: "Phao", unit: "cái", onHand: 5 }];
const draft = { reason: "Đứt dây", photos: [new Blob()], materials: [] };

describe("việc làm được với luống", () => {
  it("theo trạng thái", () => {
    expect(laneActions(lane)).toEqual(["damage", "stop"]);
    expect(laneActions({ ...lane, isDamaged: true })).toEqual(["repair", "stop"]);
    expect(laneActions({ ...lane, isDamaged: true, isOutOfService: true })).toEqual(["restore"]);
    expect(laneActions({ ...lane, statusId: 2002 })).toEqual([]);
  });
  it("nhãn ưu tiên ngừng dùng, hỏng rồi mới tới trạng thái nuôi", () => {
    expect(laneLabel({ ...lane, isDamaged: true, isOutOfService: true }).text).toBe("Ngừng dùng");
    expect(laneLabel({ ...lane, isDamaged: true }).text).toBe("Đang hỏng");
    expect(laneLabel(lane).text).toBe("Đang nuôi");
  });
});

describe("phiếu sự cố", () => {
  it("báo hỏng cần lý do và ảnh", () => {
    expect(laneActionError("damage", draft, [])).toBe("");
    expect(laneActionError("damage", { ...draft, photos: [] }, [])).toMatch(/ảnh/);
    expect(laneActionError("stop", { ...draft, reason: " " }, [])).toMatch(/lý do/);
    expect(laneActionError("repair", { ...draft, reason: "", photos: [] }, [])).toBe("");
  });
  it("vật tư phải có số lượng và không quá tồn kho", () => {
    const using = (quantity: string) => laneActionError("repair", { ...draft, materials: [{ itemId: "a", quantity }] }, stock);
    expect(using("5")).toBe("");
    expect(using("")).toMatch(/Nhập số lượng Phao/);
    expect(using("6")).toMatch(/chỉ còn 5 cái/);
  });
});

describe("tiến độ luống", () => {
  const now = { seededPercent: 60, harvestedPercent: null };
  it("phần trăm từ 0 đến 100 và phải có đổi", () => {
    expect(progressError(now, { seeded: "60", harvested: "" })).toMatch(/Chưa có thay đổi/);
    expect(progressError(now, { seeded: "100", harvested: "" })).toBe("");
    expect(progressError(now, { seeded: "101", harvested: "" })).not.toBe("");
    expect(progressError(now, { seeded: "", harvested: "" })).not.toBe("");
  });
  it("chỉ nêu phần có đổi", () => {
    expect(progressChangeText({ at: "", byName: null, reason: null, oldSeededPercent: 60, seededPercent: 100, oldHarvestedPercent: null, harvestedPercent: null })).toBe("Đã thả 60% → 100%");
  });
});
