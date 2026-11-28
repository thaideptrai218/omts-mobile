import type {
  CreateWorkDayPlan, DeadlineMinutes, OutsiderBody, PlanAvailability, PlanResponsible, WorkDayPlan,
} from "@/features/workforce/models/WorkDayPlan";
import { api } from "@/services/httpClient";

const BASE = "/api/work-day-plans";

/** Kế hoạch của các vùng người dùng được xem, từ ngày đến ngày; không có thành viên và người thuê ngoài. */
export const workDayPlans = (from: string, to: string) => api<WorkDayPlan[]>(`${BASE}?from=${from}&to=${to}`);
export const getWorkDayPlan = (id: string) => api<WorkDayPlan>(`${BASE}/${id}`);
export const planResponsibles = (zoneId: string) => api<PlanResponsible[]>(`${BASE}/responsibles?zoneId=${zoneId}`);

/** Tối đa 200 người mỗi lần hỏi. */
export const AVAILABILITY_LIMIT = 200;
export const planAvailability = (day: string, employeeIds: string[]) =>
  api<PlanAvailability[]>(`${BASE}/availability?date=${day}${employeeIds.slice(0, AVAILABILITY_LIMIT).map(id => `&employeeIds=${id}`).join("")}`);

export const createWorkDayPlan = (body: CreateWorkDayPlan) => api<WorkDayPlan>(BASE, { method: "POST", body });
export const cancelWorkDayPlan = (plan: WorkDayPlan, reason: string) =>
  api<WorkDayPlan>(`${BASE}/${plan.id}/cancel`, { method: "POST", body: { reason: reason || null, rowVersion: plan.rowVersion } });
export const completeWorkDayPlan = (plan: WorkDayPlan) =>
  api<WorkDayPlan>(`${BASE}/${plan.id}/complete`, { method: "POST", body: { rowVersion: plan.rowVersion } });

export const invitePlanMembers = (id: string, employeeIds: string[], deadlineMinutes: DeadlineMinutes) =>
  api<WorkDayPlan>(`${BASE}/${id}/invite`, { method: "POST", body: { employeeIds, deadlineMinutes } });
/** `moveExisting` gửi lại sau khi người dùng đồng ý chuyển người đang ở bè hoặc kế hoạch khác trong ngày (MSG-LABOR-06). */
export const confirmPlanMember = (id: string, memberId: string, reason: string, moveExisting: boolean) =>
  api<WorkDayPlan>(`${BASE}/${id}/members/${memberId}/confirm`, { method: "POST", body: { reason, moveExisting } });
export const removePlanMember = (id: string, memberId: string, reason: string) =>
  api<WorkDayPlan>(`${BASE}/${id}/members/${memberId}/remove`, { method: "POST", body: { reason: reason || null } });
export const setRequiredPeople = (plan: WorkDayPlan, requiredPeople: number) =>
  api<WorkDayPlan>(`${BASE}/${plan.id}/required-people`, { method: "PUT", body: { requiredPeople, rowVersion: plan.rowVersion } });

export const addPlanOutsider = (id: string, body: OutsiderBody) => api<WorkDayPlan>(`${BASE}/${id}/outsiders`, { method: "POST", body });
export const editPlanOutsider = (id: string, outsiderId: string, rowVersion: string, body: OutsiderBody) =>
  api<WorkDayPlan>(`${BASE}/${id}/outsiders/${outsiderId}`, { method: "PUT", body: { ...body, rowVersion } });
export const removePlanOutsider = (id: string, outsiderId: string) => api<WorkDayPlan>(`${BASE}/${id}/outsiders/${outsiderId}`, { method: "DELETE" });
