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
    const withBody = notice("WORK_DAY_PLAN_CHANGED", { body: "Kế hoạch KNL000001 đổi giờ bắt đầu." });
    expect(kindOf(withBody).body(withBody)).toBe("Kế hoạch KNL000001 đổi giờ bắt đầu.");
    // Máy chủ còn gọi bước khóa đội là "chốt lịch"; app gọi là "chốt người" (chốt 09/12/2026).
    const locked = notice("WORK_DAY_PLAN_CHANGED", { body: "Lịch đã chốt. Người phụ trách đã chốt lịch kế hoạch KNL000001." });
    expect(kindOf(locked).body(locked)).toBe("Đã chốt người. Người phụ trách đã chốt người kế hoạch KNL000001.");
    const bare = notice("WORK_DAY_PLAN_CHANGED");
    expect(kindOf(bare).body(bare)).toContain("KNL000001");
  });
});

describe("notice types the phone used to show as a bare \"Thông báo mới\"", () => {
  // Các loại backend đang gửi mà trước 06/12/2026 app chưa có câu tiếng Việt.
  const TYPES = [
    "CUSTOMER_MONEY_OWED_BACK", "SALES_RETURN_RECORDED", "PENDING_SALE_STOPPED", "SUPPLIER_SMS_BUDGET", "LANE_DAMAGED", "LANE_OUT_OF_SERVICE",
    "LANE_PROGRESS_CHANGED", "NURSERY_RECORDED", "WORK_DAY_PLAN_ORDER", "PURCHASE_SHIFT_ASSIGNED", "EMPLOYEE_ACCOUNT_CREATED_VIA_ZALO", "ZALO_ZNS_AUTH_FAILED",
  ];

  it("has a Vietnamese title and a short sentence for each, even without parameters", () => {
    for (const type of TYPES) {
      const bare = notice(type, { relatedRecordType: null, relatedRecordId: null, relatedRecordCode: null });
      expect(kindOf(bare).title, type).not.toBe("Thông báo mới");
      expect(kindOf(bare).body(bare), type).not.toBe("");
    }
  });

  const raft = (type: string, sentence: string) =>
    notice(type, { messageCode: "MINI_APP_NOTIFICATION", messageParams: { text: sentence }, relatedRecordType: "Raft", relatedRecordId: "raft-1", relatedRecordCode: "B01" });

  it("rewrites the server's English lane sentences in Vietnamese and opens the raft", () => {
    const damaged = raft("LANE_DAMAGED", "Raft B01, lane 3 is reported damaged: Gãy cọc. Seeding and harvest on it are blocked until it is repaired.");
    expect(kindOf(damaged).body(damaged)).toBe("Bè B01, luống 3 được báo hư hỏng: Gãy cọc. Thả giống và thu hoạch trên luống bị chặn cho tới khi sửa xong.");
    expect(notificationTarget(damaged, true)).toBe("/manage/rafts/raft-1");

    const lost = raft("LANE_OUT_OF_SERVICE", "Raft B01, lane 4 is out of service: Chìm phao. The seed on it is recorded as lost.");
    expect(kindOf(lost).body(lost)).toBe("Bè B01, luống 4 đã ngừng sử dụng: Chìm phao. Giống trên luống được ghi là mất.");

    const progress = raft("LANE_PROGRESS_CHANGED", "Raft B01, lane 2: seeded 40% to 62.5%, harvested not entered to 10% (Đếm lại (lần 2)).");
    expect(kindOf(progress).body(progress)).toBe("Bè B01, luống 2: sửa tay thả giống từ 40% thành 62,5%, thu hoạch từ chưa nhập thành 10%. Lý do: Đếm lại (lần 2).");

    // Câu khác mẫu (máy chủ đổi chữ): không hiện tiếng Anh, chỉ hiện câu ngắn của loại.
    const other = raft("LANE_DAMAGED", "Lane 3 of raft B01 broke.");
    expect(kindOf(other).body(other)).toBe("Một luống được báo hư hỏng. Thả giống và thu hoạch trên luống bị chặn cho tới khi sửa xong.");
  });

  it("rewrites the nursery sentences with Vietnamese numbers and opens nothing", () => {
    const done = notice("NURSERY_RECORDED", {
      messageCode: "MINI_APP_NOTIFICATION", relatedRecordType: "NurseryBatch", relatedRecordCode: "UG000004",
      messageParams: { text: "Nursery batch UG000004 in zone V01 is done: about 9500 of 12000 pieces survived (counted by eye) and are ready to be seeded." },
    });
    expect(kindOf(done).body(done)).toBe("Đợt ươm UG000004 ở vùng V01 đã xong: còn sống khoảng 9.500 trên 12.000 con (đếm bằng mắt), sẵn sàng thả giống.");
    expect(notificationTarget(done, true)).toBeNull();
    const bare = notice("NURSERY_RECORDED", { relatedRecordCode: "UG000004" });
    expect(kindOf(bare).body(bare)).toBe("Đợt ươm UG000004 vừa được cập nhật.");
  });

  it("tells the Owner the cooperative owes a customer after an invoice change or a return, and opens the pay-back screen", () => {
    const cut = notice("CUSTOMER_MONEY_OWED_BACK", {
      messageCode: "MSG-SALE-18", relatedRecordType: "SalesInvoice", relatedRecordId: "inv-1",
      messageParams: { user_name: "Kế toán Lan", action_text: "cut the price of", invoice_code: "HD000012", customer_name: "Anh Tư", owed_back_amount: 250000 },
    });
    expect(kindOf(cut).body(cut)).toBe("Kế toán Lan đã giảm giá hóa đơn HD000012 của Anh Tư. HTX đang nợ Anh Tư 250.000 đ. Hãy trả lại tiền cho khách.");
    expect(notificationTarget(cut, true)).toBe("/manage/customer-payments/pay-back");

    const params = {
      user_name: "Chủ HTX", return_code: "TH000003", invoice_code: "HD000012", customer_name: "a walk-in customer", return_value: 600000,
      back_for_sale_kg: 10, discarded_kg: 2.5, debt_amount: -100000,
    };
    const owed = notice("CUSTOMER_MONEY_OWED_BACK", { messageCode: "MSG-CLAIM-05", messageParams: params });
    expect(kindOf(owed).body(owed)).toBe(
      "Chủ HTX đã ghi phiếu trả TH000003 của hóa đơn HD000012 (khách lẻ, 600.000 đ): 10 kg nhập lại để bán, 2,5 kg bỏ. HTX còn nợ khách lẻ 100.000 đ. Hãy trả lại tiền cho khách.");

    const recorded = notice("SALES_RETURN_RECORDED", { messageCode: "MSG-CLAIM-05", messageParams: params, relatedRecordType: "SalesInvoice", relatedRecordId: "inv-1" });
    expect(kindOf(recorded).body(recorded)).toContain("phiếu trả TH000003");
    expect(notificationTarget(recorded, true)).toBe("/manage/invoices/inv-1");
  });

  it("mentions the cash of a stopped sale only when there was some", () => {
    const stopped = (cash: number) => notice("PENDING_SALE_STOPPED", { messageCode: "MSG-SALE-24", messageParams: { invoice_code: "HD000020", total_amount: 1500000, cash_amount: cash } });
    expect(kindOf(stopped(500000)).body(stopped(500000))).toBe(
      "Đơn bán HD000020 (1.500.000 đ) đã bị dừng cuối ngày vì tiền chuyển khoản chưa về. Tiền mặt 500.000 đ đã được ghi cùng đơn.");
    expect(kindOf(stopped(0)).body(stopped(0))).toBe("Đơn bán HD000020 (1.500.000 đ) đã bị dừng cuối ngày vì tiền chuyển khoản chưa về.");
  });

  it("counts the supplier payment messages of the day", () => {
    const budget = notice("SUPPLIER_SMS_BUDGET", { messageCode: "MSG-PURCHASE-11", messageParams: { sent_count: 1600, daily_budget: 2000, percent: 80 } });
    expect(kindOf(budget).body(budget)).toBe("Hôm nay đã gửi 1.600 trên 2.000 tin nhắn thanh toán nhà cung cấp (80% ngân sách trong ngày).");
  });

  it("shows the server's Vietnamese sentence and opens the employee, the plan or my work", () => {
    const created = notice("EMPLOYEE_ACCOUNT_CREATED_VIA_ZALO", {
      messageCode: "MINI_APP_NOTIFICATION", messageParams: { text: "Tài khoản nhân viên được tạo qua Zalo: Nguyễn Văn A, SĐT 09******67" },
      relatedRecordType: "Employee", relatedRecordId: "emp-1",
    });
    expect(kindOf(created).body(created)).toBe("Tài khoản nhân viên được tạo qua Zalo: Nguyễn Văn A, SĐT 09******67");
    expect(notificationTarget(created, true)).toBe("/manage/employees/emp-1");

    const order = notice("WORK_DAY_PLAN_ORDER", { body: "Việc Thu hoạch, nơi Bè B01, ngày 07/12/2026. Đội (3 người). Tới nơi thì mở điểm danh vào ca." });
    expect(kindOf(order).body(order)).toContain("Tới nơi thì mở điểm danh");
    expect(notificationTarget(order, true)).toBe("/manage/work-plans?plan=plan-1");

    expect(notificationTarget(notice("PURCHASE_SHIFT_ASSIGNED"), false)).toBe("/account/work");
    expect(notificationTarget(notice("PURCHASE_SHIFT_INVITED"), false)).toBe("/account/work");
  });
});

describe("a list of customer payments confirmed by the Accountant (MSG-DEBT-03)", () => {
  const batch = (params: Record<string, unknown>) => notice("CUSTOMER_PAYMENT_TRANSACTION", {
    messageCode: "MSG-DEBT-03", relatedRecordType: "CustomerPayment", relatedRecordId: null, relatedRecordCode: null,
    messageParams: {
      user_name: "Kế toán A", transaction_kind: "Confirmations",
      confirmed_codes: [], confirmed_count: 0, confirmed_more_count: 0, confirmed_amount: 0,
      cancelled_codes: [], cancelled_count: 0, cancelled_more_count: 0, cancelled_amount: 0,
      settled_codes: [], settled_count: 0, settled_more_count: 0, settled_amount: 0,
      debts: [], debts_more_count: 0, ...params,
    } as NotificationView["messageParams"],
  });

  it("says the debts did not change when payments are only confirmed", () => {
    const n = batch({ confirmed_codes: ["PT001"], confirmed_count: 1, confirmed_amount: 500000 });
    expect(kindOf(n).body(n)).toBe("Kế toán A xác nhận 1 khoản thu (PT001), tổng 500.000 đ. Công nợ của khách không đổi.");
  });

  it("names the settled transfers and the debt of the profile they were attached to, with nothing cancelled", () => {
    const n = batch({
      confirmed_codes: ["PT001"], confirmed_count: 1, confirmed_amount: 500000,
      settled_codes: ["PT007", "PT008"], settled_count: 2, settled_amount: 300000,
      debts: [{ customer_name: "Anh Ba", debt_amount: 1200000 }],
    });
    expect(kindOf(n).body(n)).toBe(
      "Kế toán A xác nhận 1 khoản thu (PT001), tổng 500.000 đ và xử lý 2 khoản chuyển khoản chưa gắn khách hàng (PT007, PT008), tổng 300.000 đ. Anh Ba còn nợ HTX 1.200.000 đ.");
  });

  it("joins three parts and counts the debts it does not name", () => {
    const n = batch({
      confirmed_codes: ["PT001"], confirmed_count: 1, confirmed_amount: 100000,
      cancelled_codes: ["PT002"], cancelled_count: 1, cancelled_amount: 200000,
      settled_codes: ["PT003"], settled_count: 11, settled_more_count: 10, settled_amount: 300000,
      debts: [{ customer_name: "Chị Tư", debt_amount: -50000 }], debts_more_count: 2,
    });
    expect(kindOf(n).body(n)).toBe(
      "Kế toán A xác nhận 1 khoản thu (PT001), tổng 100.000 đ, hủy 1 khoản thu (PT002), tổng 200.000 đ và xử lý 11 khoản chuyển khoản chưa gắn khách hàng (PT003 và 10 khoản khác), tổng 300.000 đ. "
      + "HTX còn nợ Chị Tư 50.000 đ. Công nợ của 2 khách khác cũng đã đổi.");
  });
});
