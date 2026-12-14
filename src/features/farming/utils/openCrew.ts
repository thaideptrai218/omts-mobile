import type { OpenAttendanceEmployee } from "@/features/farming/models/Seeding";
import { isApiError } from "@/services/errors";

/**
 * Những người trong đội còn chưa chấm công ra khi hoàn tất một việc (409 MSG-LABOR-37); null với lỗi khác. Chỉ Chủ HTX gửi lại được, kèm lý do.
 */
export function openCrewOf(error: unknown): OpenAttendanceEmployee[] | null {
  if (!isApiError(error, "MSG-LABOR-37")) return null;
  return Array.isArray(error.details.employees) ? (error.details.employees as OpenAttendanceEmployee[]) : [];
}

/** "An, Bình": tên những người chưa chấm công ra. */
export const openCrewNames = (crew: readonly OpenAttendanceEmployee[]) => crew.map((e) => e.name).join(", ") || "Còn người trong đội";
