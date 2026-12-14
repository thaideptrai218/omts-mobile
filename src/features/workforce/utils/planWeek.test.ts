import type { MemberState, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { describe, expect, it } from "vitest";
import { dayTitle, peopleOfWeek, weekDays, weekStart, weekTitle } from "./planWeek";

const plan = (id: string, workDate: string, members: [string, MemberState][], status = "Ready") =>
  ({ id, workDate, startsAt: null, status, members: members.map(([name, state]) => ({ employeeId: name, name, state })) }) as unknown as WorkDayPlan;

describe("lịch tuần", () => {
  it("tuần bắt đầu Thứ Hai, kể cả khi đang xem Chủ nhật", () => {
    expect(weekStart("2026-12-11")).toBe("2026-12-07");
    expect(weekStart("2026-12-13")).toBe("2026-12-07");
    expect(weekStart("2026-12-07")).toBe("2026-12-07");
    expect(weekDays("2026-12-28")[6]).toBe("2027-01-03");
  });

  it("tên ngày và tên tuần", () => {
    expect(dayTitle("2026-12-13")).toBe("Chủ nhật 13/12/2026");
    expect(weekTitle("2026-12-07")).toBe("07/12/2026 đến 13/12/2026");
  });

  it("gom kế hoạch theo người, bỏ người từ chối và kế hoạch đã hủy", () => {
    const people = peopleOfWeek([
      plan("b", "2026-12-09", [["Bình", "Invited"], ["An", "Accepted"]]),
      plan("a", "2026-12-08", [["An", "ConfirmedOnBehalf"], ["Chi", "Declined"]]),
      plan("c", "2026-12-10", [["An", "Accepted"]], "Cancelled"),
    ]);
    expect(people.map(p => [p.name, p.jobs.map(j => j.plan.id), p.jobs.some(j => j.waiting)])).toEqual([["An", ["a", "b"], false], ["Bình", ["b"], true]]);
  });
});
