import type { NotificationView } from "@/features/notifications/models/Notification";

/** ACCOUNT-08: chỉ giảm số chưa đọc khi máy chủ xác nhận tin này đã đọc. */
export function confirmedNoticeRead(
  previous: NotificationView, saved: NotificationView | null,
): NotificationView | null {
  return !previous.readAt && saved?.id === previous.id && saved.readAt ? saved : null;
}
