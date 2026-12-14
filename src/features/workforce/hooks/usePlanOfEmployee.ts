import { getWorkDayPlan, workDayPlans } from "@/features/workforce/services/workDayPlanService";
import { isConfirmed } from "@/features/workforce/utils/workPlanText";
import { useLoad } from "@/hooks/useLoad";

export type PlanLink = { id: string; code: string };

/**
 * Kế hoạch ngày làm của từng nhân viên trong ngày (nhân viên đã xác nhận trong kế hoạch chưa hủy): bảng phân công dùng để biết
 * dòng nào thuộc kế hoạch (không đổi hay gỡ ở bảng được) và hiện mã kế hoạch. Không tải được thì trả bảng rỗng, bảng vẫn dùng được
 * và máy chủ vẫn từ chối sửa phân công của kế hoạch (ASSIGNMENT_ON_PLAN).
 */
export function usePlanOfEmployee(day: string, enabled: boolean) {
  return useLoad(async () => {
    const byEmployee = new Map<string, PlanLink>();
    if (!enabled) return byEmployee;
    try {
      const plans = (await workDayPlans(day, day)).filter(p => p.status !== "Cancelled");
      for (const plan of await Promise.all(plans.map(p => getWorkDayPlan(p.id))))
        for (const m of plan.members ?? []) if (isConfirmed(m.state) && m.assignmentId) byEmployee.set(m.employeeId, { id: plan.id, code: plan.code });
    } catch { /* bảng vẫn dùng được khi không đọc được kế hoạch */ }
    return byEmployee;
  }, [day, enabled]);
}
