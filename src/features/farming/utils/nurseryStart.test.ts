import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { describe, expect, it } from "vitest";
import { matchesNurseryStartPlan, nurseryStartSeedLot } from "./nurseryStart";

const plan: Pick<WorkDayPlan, "kind" | "nurseryAction" | "nurseryBatch" | "sourceSeedLot"> = {
  kind: "Nursery", nurseryAction: "Start", nurseryBatch: null,
  sourceSeedLot: { id: "a", code: "LO-A", name: null },
};

describe("Đem lô giống vào ươm (NURSERY-01)", () => {
  it("chọn kế hoạch bắt đầu đúng lô hoặc kế hoạch cũ chưa có nguồn", () => {
    expect(matchesNurseryStartPlan(plan, "a")).toBe(true);
    expect(matchesNurseryStartPlan(plan, "b")).toBe(false);
    expect(matchesNurseryStartPlan({ ...plan, sourceSeedLot: null }, "b")).toBe(true);
    expect(matchesNurseryStartPlan({ ...plan, nurseryAction: "Complete" }, "a")).toBe(false);
  });

  it("ưu tiên lô của kế hoạch và chỉ điền lô yêu cầu còn hàng khi chưa có nguồn", () => {
    const lots = [{ id: "a", onHand: 0 }, { id: "b", onHand: 10 }];
    expect(nurseryStartSeedLot("a", "b", lots)).toBe("a");
    expect(nurseryStartSeedLot(undefined, "b", lots)).toBe("b");
    expect(nurseryStartSeedLot(undefined, "a", lots)).toBe("");
    expect(nurseryStartSeedLot(undefined, "c", lots)).toBe("");
  });
});
