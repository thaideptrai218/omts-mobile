import type { NotificationPage, NotificationsMarkedRead, NotificationView } from "@/features/notifications/models/Notification";
import { api } from "@/services/httpClient";

/** Thông báo in-app của người đang đăng nhập (`api/me/notifications`), mới nhất trước. */
export function listNotifications(page = 1, pageSize = 50) {
  return api<NotificationPage>(`/api/me/notifications?page=${page}&pageSize=${pageSize}`);
}

export function markNotificationRead(id: string) {
  return api<NotificationView>(`/api/me/notifications/${id}/read`, { method: "POST" });
}

export function markAllNotificationsRead() {
  return api<NotificationsMarkedRead>("/api/me/notifications/read-all", { method: "POST" });
}
