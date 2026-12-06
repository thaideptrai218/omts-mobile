import type { NotificationPreferences, NotificationPreferencesSaved, NotificationPushChange } from "@/features/notifications/models/NotificationPreferences";
import { api } from "@/services/httpClient";

/** ACS-07: các loại thông báo áp dụng cho vai trò của tài khoản, mỗi loại có bật gửi qua Zalo hay không. */
export function getNotificationPreferences() {
  return api<NotificationPreferences>("/api/me/notification-preferences");
}

/** Lưu lựa chọn; trả lại danh sách đã lưu. */
export function saveNotificationPreferences(items: NotificationPushChange[]) {
  return api<NotificationPreferencesSaved>("/api/me/notification-preferences", { method: "PUT", body: { items } });
}
