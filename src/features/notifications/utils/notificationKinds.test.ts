import type { NotificationView } from "@/features/notifications/models/Notification";
import { describe, expect, it } from "vitest";

import { canReadNotice, kindOf, notificationTarget } from "@/features/notifications/utils/notificationKinds";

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

describe("the weighing sent back and forth between the cooperative and the trader", () => {
  const lot = (type: string, over: Partial<NotificationView> = {}) =>
    notice(type, { relatedRecordType: "HarvestLot", relatedRecordId: "lot-1", relatedRecordCode: "L-B01-0212", ...over });

  it("shows the server sentence, or a short line with the lot code", () => {
    const sent = lot("HARVEST_WEIGHING_SENT", { messageParams: { text: "HTX đã gửi số cân lô L-B01-0212: 12 lồng, 560,5 kg." } });
    expect(kindOf(sent).body(sent)).toBe("HTX đã gửi số cân lô L-B01-0212: 12 lồng, 560,5 kg.");
    const bare = lot("HARVEST_WEIGHING_DISPUTED");
    expect(kindOf(bare).body(bare)).toContain("L-B01-0212");
  });

  it("opens the trader's sheet for a weighing sent, and the sheets of the lot for a report or an agreement", () => {
    // Số cân gửi cho thương lái mang id phiếu; báo sai và đồng ý gửi cho HTX mang id lô (mở danh sách phiếu của lô).
    expect(notificationTarget(lot("HARVEST_WEIGHING_SENT", { relatedRecordId: "sheet-2" }), true)).toBe("/account/weighings/sheet-2");
    expect(notificationTarget(lot("HARVEST_WEIGHING_DISPUTED"), true)).toBe("/manage/weighings/lot-1");
    expect(notificationTarget(lot("HARVEST_WEIGHING_AGREED"), true)).toBe("/manage/weighings/lot-1");
    expect(kindOf(lot("HARVEST_WEIGHING_AGREED")).title).toBe("Thương lái đồng ý số cân");
  });

  it("opens the trader's sheet when it is closed or reopened, with the reason the server wrote", () => {
    for (const type of ["HARVEST_WEIGHING_CLOSED", "HARVEST_WEIGHING_REOPENED"]) {
      const n = lot(type, { relatedRecordId: "sheet-2", messageParams: { text: "HTX chốt hộ phiếu L-B01-0212-P1. Lý do: hết pin." } });
      expect(notificationTarget(n, false)).toBe("/account/weighings/sheet-2");
      expect(kindOf(n).body(n)).toBe("HTX chốt hộ phiếu L-B01-0212-P1. Lý do: hết pin.");
      expect(kindOf(lot(type)).body(lot(type))).toContain("L-B01-0212");
    }
  });

  it("keeps the notices of the cooperative's sheets from anyone but the Owner, also the old ones", () => {
    for (const type of ["HARVEST_WEIGHING_DISPUTED", "HARVEST_WEIGHING_AGREED"]) {
      expect(canReadNotice(lot(type), true)).toBe(true);
      expect(canReadNotice(lot(type), false)).toBe(false);
    }
    for (const type of ["HARVEST_WEIGHING_SENT", "HARVEST_WEIGHING_CLOSED", "HARVEST_WEIGHING_REOPENED", "HARVEST_LOT_RECORDED"]) expect(canReadNotice(lot(type), false)).toBe(true);
  });

  it("does not open the cooperative's sheets for anyone but the Owner", () => {
    expect(notificationTarget(lot("HARVEST_WEIGHING_DISPUTED"), false)).toBeNull();
    expect(notificationTarget(lot("HARVEST_WEIGHING_AGREED"), false)).toBeNull();
    expect(notificationTarget(lot("HARVEST_LOT_RECORDED"), false)).toBeNull();
    expect(notificationTarget(lot("HARVEST_LOT_RECORDED"), true)).toBe("/manage/weighings");
  });
});

describe("work-day plan notifications for an employee", () => {
  it("titles an unsuccessful invitation and opens the invitations screen on that plan", () => {
    const n = notice("WORK_DAY_PLAN_UNSUCCESSFUL");
    expect(kindOf(n).title).toBe("Lời mời không thành công");
    expect(notificationTarget(n, true)).toBe("/account/work-invitations?plan=plan-1");
  });

  it("titles a changed plan and opens the invitations screen on that plan", () => {
    const n = notice("WORK_DAY_PLAN_CHANGED");
    expect(kindOf(n).title).toBe("Lịch làm việc thay đổi");
    expect(notificationTarget(n, true)).toBe("/account/work-invitations?plan=plan-1");
  });

  it("keeps the server sentence when there is one and falls back to a Vietnamese line", () => {
    const withBody = notice("WORK_DAY_PLAN_CHANGED", { body: "Lịch đã chốt." });
    expect(kindOf(withBody).body(withBody)).toBe("Lịch đã chốt.");
    const bare = notice("WORK_DAY_PLAN_CHANGED");
    expect(kindOf(bare).body(bare)).toContain("KNL000001");
  });
});
