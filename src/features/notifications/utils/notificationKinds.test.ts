import type { NotificationView } from "@/features/notifications/models/Notification";
import { describe, expect, it } from "vitest";

import { kindOf, notificationTarget, titleOf } from "@/features/notifications/utils/notificationKinds";

const notice = (type: string, over: Partial<NotificationView> = {}): NotificationView => ({
  id: "n1",
  type,
  title: "Work plan",
  body: null,
  messageCode: null,
  messageParams: null,
  mandatory: false,
  relatedRecordType: "WorkDayPlan",
  relatedRecordId: "plan-1",
  relatedRecordCode: "KNL000001",
  createdAt: "2026-12-02T06:00:00+07:00",
  readAt: null,
  ...over,
});

describe("work-day plan notifications for an employee", () => {
  it("titles an unsuccessful invitation and opens the invitations screen on that plan", () => {
    const n = notice("WORK_DAY_PLAN_UNSUCCESSFUL");
    expect(kindOf(n).title).toBe("Lời mời không thành công");
    expect(notificationTarget(n)).toBe("/account/work-invitations?plan=plan-1");
  });

  it("titles a changed plan and opens the invitations screen on that plan", () => {
    const n = notice("WORK_DAY_PLAN_CHANGED");
    expect(kindOf(n).title).toBe("Lịch làm việc thay đổi");
    expect(notificationTarget(n)).toBe("/account/work-invitations?plan=plan-1");
  });

  it("keeps the server sentence when there is one and falls back to a Vietnamese line", () => {
    const withBody = notice("WORK_DAY_PLAN_CHANGED", { body: "Lịch đã chốt." });
    expect(kindOf(withBody).body(withBody)).toBe("Lịch đã chốt.");
    const bare = notice("WORK_DAY_PLAN_CHANGED");
    expect(kindOf(bare).body(bare)).toContain("KNL000001");
  });

  it("shows the server title when it is Vietnamese and the kind title otherwise", () => {
    expect(titleOf(notice("WORK_DAY_PLAN_CHANGED", { title: "Lịch đã chốt" }))).toBe("Lịch đã chốt");
    expect(titleOf(notice("WORK_DAY_PLAN_CHANGED", { title: "Plan locked" }))).toBe("Lịch làm việc thay đổi");
    expect(titleOf(notice("WORK_DAY_PLAN_INVITED", { title: "Lời mời làm việc" }))).toBe("Lời mời làm việc");
    expect(titleOf(notice("WORK_DAY_PLAN_STAFFING", { title: "Thiếu người" }))).toBe("Kế hoạch ngày làm");
  });

  it("opens the manager plan screen for a work order and shows the server title and body", () => {
    const n = notice("WORK_DAY_PLAN_ORDER", { title: "Lệnh làm việc KNL000001", body: "Kế hoạch đã chốt, bè B01, 06:00." });
    expect(titleOf(n)).toBe("Lệnh làm việc KNL000001");
    expect(kindOf(n).body(n)).toBe("Kế hoạch đã chốt, bè B01, 06:00.");
    expect(notificationTarget(n)).toBe("/manage/work-plans?plan=plan-1");
    expect(titleOf(notice("WORK_DAY_PLAN_ORDER", { title: "Work order" }))).toBe("Lệnh làm việc");
  });
});
