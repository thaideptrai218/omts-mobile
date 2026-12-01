import type { TodayJob } from "@/features/workforce/models/AttendanceSession";
import type { MyWorkDayInvitation } from "@/features/workforce/models/WorkDayInvitation";
import { isConfirmed, planHours, planPlace } from "@/features/workforce/utils/workPlanText";

/**
 * Việc của nhân viên hôm nay cho thẻ "Việc hôm nay" ở trang chủ: kế hoạch ngày `today` mà nhân viên đã nhận (hoặc được xác nhận thay), chưa hủy và chưa
 * hoàn thành, xếp theo giờ bắt đầu (kế hoạch chưa có giờ xuống cuối).
 */
export function todayJobs(rows: MyWorkDayInvitation[], today: string): TodayJob[] {
  return rows
    .filter((r) => r.workDate === today && isConfirmed(r.state) && r.planStatus !== "Cancelled" && r.planStatus !== "Completed")
    .sort((a, b) => (a.startsAt ?? "9999").localeCompare(b.startsAt ?? "9999"))
    .map((r) => ({ planId: r.planId, planCode: r.planCode, place: planPlace(r), hours: planHours(r) }));
}
