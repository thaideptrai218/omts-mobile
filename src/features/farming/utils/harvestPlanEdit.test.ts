import type { HarvestPlan, HarvestPlanLine } from "@/features/farming/models/HarvestPlan";
import { describe, expect, it } from "vitest";

import { copiedLineDraft, editPlanBody, lockedLine, planLineDraft } from "@/features/farming/utils/harvestPlanEdit";

const line = (patch: Partial<HarvestPlanLine> = {}): HarvestPlanLine => ({
  id: "l1", lineNumber: 1, raftId: "r1", raftCode: "B01", zone: { id: "z", code: "V1", name: "Vùng 1" }, expectedProduct: null, expectedCageCount: 2.5, note: "gần bờ", state: "Open", lot: null,
  lanes: [], canHarvest: true, locked: false, expectedHarvestDate: null,
  workPlan: { id: "w", code: "KHN1", status: "Ready", requiredPeople: 4, present: 4, missing: 0, full: true, responsible: { id: "a", name: "An" } }, ...patch,
});
const plan = (lines: HarvestPlanLine[]) => ({ id: "p", code: "KHT1", plannedAt: "2026-12-12T00:00:00Z", rowVersion: "v", lines } as HarvestPlan);

describe("sửa kế hoạch thu hoạch", () => {
  it("dòng đang có vào form giữ đủ số lồng, số người, người phụ trách", () => {
    expect(planLineDraft(line())).toMatchObject({ id: "l1", cages: "2,5", people: "4", responsible: "a", note: "gần bờ" });
    expect(copiedLineDraft(line())).toMatchObject({ id: undefined, raftId: "r1", responsible: "" });
  });

  it("bè đã khóa gửi lại y nguyên dù form có đổi", () => {
    const p = plan([line({ locked: true })]);
    const body = editPlanBody(p, "2026-12-12T07:00:00+07:00", "", ["o"], [{ ...planLineDraft(p.lines[0]), cages: "9", note: "khác" }]);
    expect(body.lines).toEqual([{ id: "l1", raftId: "r1", laneNumbers: [], expectedCageCount: 2.5, note: "gần bờ", requiredPeople: null, responsibleAccountId: null }]);
    expect(lockedLine(p, planLineDraft(p.lines[0]))?.id).toBe("l1");
  });

  it("bè sửa được thì gửi số mới, bè mới không có id", () => {
    const p = plan([line()]);
    const body = editPlanBody(p, "2026-12-13T07:00:00+07:00", " sớm ", ["o", "o"], [
      { ...planLineDraft(p.lines[0]), cages: "0,5", people: "6" },
      { key: "n", raftId: "r2", cages: "", typed: false, people: "1", responsible: "" },
    ]);
    expect(body).toMatchObject({ plannedAt: "2026-12-13T07:00:00+07:00", note: "sớm", salesOrderIds: ["o"] });
    expect(body.lines[0]).toMatchObject({ id: "l1", expectedCageCount: 0.5, requiredPeople: 6, responsibleAccountId: "a", note: "gần bờ" });
    expect(body.lines[1]).not.toHaveProperty("id");
  });

  it("không dời lịch thì gửi lại đúng giờ máy chủ trả", () => {
    expect(editPlanBody(plan([line()]), "2026-12-12T07:00:00+07:00", "", ["o"], []).plannedAt).toBe("2026-12-12T00:00:00Z");
  });
});
