import type { NotificationView } from "@/features/notifications/models/Notification";
import { describe, expect, it } from "vitest";
import { confirmedNoticeRead } from "./noticeRead";

const notice: NotificationView = {
  id: "tin-1", type: "", title: "", body: null, messageCode: null, messageParams: null,
  mandatory: false, relatedRecordType: null, relatedRecordId: null, relatedRecordCode: null,
  createdAt: "2026-12-12T08:00:00+07:00", readAt: null,
};

describe("Xác nhận đã đọc thông báo (ACCOUNT-08)", () => {
  it("giữ tin chưa đọc khi lần ghi lỗi hoặc khi máy chủ chưa trả thời điểm đọc", () => {
    expect(confirmedNoticeRead(notice, null)).toBeNull();
    expect(confirmedNoticeRead(notice, notice)).toBeNull();
    expect(notice.readAt).toBeNull();
  });

  it("dùng thời điểm đọc trên máy chủ và chỉ tính một lần", () => {
    const saved = { ...notice, readAt: "2026-12-12T08:02:00+07:00" };
    expect(confirmedNoticeRead(notice, saved)).toEqual(saved);
    expect(confirmedNoticeRead(saved, saved)).toBeNull();
    expect(confirmedNoticeRead(notice, { ...saved, id: "tin-2" })).toBeNull();
  });
});
