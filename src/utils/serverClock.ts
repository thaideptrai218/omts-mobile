/*
 * Đồng hồ máy chủ cho đếm ngược hạn trả lời: đồng hồ điện thoại có thể lệch vài phút. Mỗi phản hồi có header `Date` thì ghi lại độ lệch
 * (giờ máy chủ trừ giờ máy); không có header (trình duyệt chỉ cho đọc `Date` khi backend khai báo trong Access-Control-Expose-Headers)
 * thì độ lệch là 0 và app dùng đồng hồ máy như trước.
 */

let offsetMs = 0;

/** Ghi độ lệch từ header `Date` của một phản hồi; header thiếu hoặc không đọc được thì giữ độ lệch đang có. */
export function noteServerDate(header: string | null | undefined, localNow: number = Date.now()): void {
  if (!header) return;
  const at = Date.parse(header);
  if (!Number.isNaN(at)) offsetMs = at - localNow;
}

/** Giờ hiện tại theo đồng hồ máy chủ (mili giây). */
export const serverNow = (localNow: number = Date.now()): number => localNow + offsetMs;

/** Chỉ để kiểm thử. */
export const serverOffsetMs = (): number => offsetMs;
