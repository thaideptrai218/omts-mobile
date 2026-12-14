import type {
  AttendanceScanBody, AttendanceSession, AttendanceSessionLive, AttendanceSessionOpened, OpenAttendanceSession,
} from "@/features/workforce/models/AttendanceSession";
import type { EmployeeRequest, SubmitEmployeeRequest } from "@/features/workforce/models/EmployeeRequest";
import type {
  AttendanceScanned, CreateWorkDayPlan, DeadlineMinutes, OutsiderBody, PlanAttendanceAction, PlanAvailability, PlanJobTypeRef, PayOutsiderBody, PlanNursingBatchPage,
  PlanResponsible, PlanSeedingOptions, PlanSeedLotOption, UpdateWorkDayPlan, WorkDayPlan,
} from "@/features/workforce/models/WorkDayPlan";
import type { WorkShiftOption } from "@/features/workforce/models/WorkShift";
import { isApiError } from "@/services/errors";
import { api } from "@/services/httpClient";
import { queryString } from "@/utils/queryString";

const BASE = "/api/work-day-plans";

/** Kế hoạch của các vùng người dùng được xem, từ ngày đến ngày; không có thành viên và người thuê ngoài. */
export const workDayPlans = (from: string, to: string) => api<WorkDayPlan[]>(`${BASE}?from=${from}&to=${to}`);
export const getWorkDayPlan = (id: string) => api<WorkDayPlan>(`${BASE}/${id}`);
/** Chi tiết (có người làm) của nhiều kế hoạch, mỗi lượt 6 kế hoạch để không dồn lên máy chủ. */
export async function workDayPlanDetails(ids: string[]): Promise<WorkDayPlan[]> {
  const found: WorkDayPlan[] = [];
  for (let i = 0; i < ids.length; i += 6) found.push(...await Promise.all(ids.slice(i, i + 6).map(getWorkDayPlan)));
  return found;
}
/**
 * Người phụ trách điểm danh hộ (vào ca hoặc ra ca) một người đã xác nhận; máy chủ trả cả kế hoạch. Người từng bị từ chối khi quét
 * thì bắt buộc `reason` (400 field "Reason"); lý do được lưu kèm giờ.
 */
export const recordForMember = (id: string, memberId: string, action: PlanAttendanceAction, reason?: string) =>
  api<WorkDayPlan>(`${BASE}/${id}/members/${memberId}/${action === "CheckIn" ? "check-in" : "check-out"}`, { method: "POST", body: reason ? { reason } : undefined });
/**
 * Nhân viên quét mã điểm danh: máy chủ kiểm tra mã, phiên, vị trí và máy rồi ghi giờ vào hoặc giờ ra cho hồ sơ nhân viên gắn với tài khoản.
 * Lần quét bị từ chối cũng được máy chủ ghi lại (xem `scanAttemptId` trong lỗi).
 */
export const scanAttendance = (body: AttendanceScanBody) => api<AttendanceScanned>(`${BASE}/attendance-scans`, { method: "POST", body });

/**
 * Yêu cầu chấm công gửi từ một lần quét bị từ chối, bằng tài khoản Zalo gắn với hồ sơ nhân viên. Backend nhận yêu cầu loại này ở đây chứ không ở
 * `api/me/leave-requests`. Cùng nội dung với yêu cầu thường kèm `scanAttemptId`; 403 khi tài khoản chưa gắn hồ sơ nhân viên.
 */
export const submitAttendanceRequest = (body: SubmitEmployeeRequest) => api<EmployeeRequest>(`${BASE}/attendance-requests`, { method: "POST", body });

// Phiên điểm danh (người phụ trách hoặc Chủ HTX; kế hoạch đã chốt hoặc đang làm, đúng ngày làm).
/** Mở phiên và nhận mã đầu tiên; đã có phiên mở thì 409 SESSION_ALREADY_OPEN. */
export const openAttendanceSession = (planId: string, body: OpenAttendanceSession) =>
  api<AttendanceSessionOpened>(`${BASE}/${planId}/attendance-sessions`, { method: "POST", body });
/** Phiên chưa đóng của chiều này kèm mã mới, người đã quét và lần bị từ chối; 404 khi kế hoạch chưa có phiên. */
export const currentAttendanceSession = (planId: string, action: PlanAttendanceAction) =>
  api<AttendanceSessionLive>(`${BASE}/${planId}/attendance-sessions/current?action=${action}`);
/** Thêm thời gian của cài đặt (mặc định 15 phút); 409 SESSION_TOO_LONG khi phiên sẽ dài quá 4 giờ kể từ lúc mở. */
export const extendAttendanceSession = (planId: string, sessionId: string) =>
  api<AttendanceSession>(`${BASE}/${planId}/attendance-sessions/${sessionId}/extend`, { method: "POST" });
/** Đóng phiên ngay: các mã cũ chết ngay. Gọi lại không đổi gì. */
export const closeAttendanceSession = (planId: string, sessionId: string) =>
  api<AttendanceSession>(`${BASE}/${planId}/attendance-sessions/${sessionId}/close`, { method: "POST" });
export const planResponsibles = (zoneId: string) => api<PlanResponsible[]>(`${BASE}/responsibles?zoneId=${zoneId}`);

/** Kế hoạch Thả giống: bè nào thả được (đọc làn theo ngày làm, không sau hôm nay) và các đợt ươm nguồn còn giống của vùng. */
export const planSeedingOptions = (zoneId: string, day: string, planId?: string) =>
  api<PlanSeedingOptions>(`${BASE}/seeding-options${queryString({ zoneId, date: day, planId })}`);
/** Kế hoạch Ươm giống Bắt đầu: các lô giống còn tồn kho, kèm phần các kế hoạch ươm khác đang giữ. `planId` là kế hoạch đang sửa (phần nó giữ không tính). */
export const planSeedLotOptions = (zoneId: string, planId?: string) => api<PlanSeedLotOption[]>(`${BASE}/seed-lot-options${queryString({ zoneId, planId })}`);
/** Kế hoạch Ươm giống Chăm sóc hoặc Hoàn tất: các đợt ươm đang ươm của vùng (tối đa 100, máy chủ không cho trang lớn hơn), theo mã. */
export const planNursingBatches = async (zoneId: string) =>
  (await api<PlanNursingBatchPage>(`/api/nursery-batches?zoneId=${zoneId}&status=nursing&sortBy=code&sortDir=asc&pageSize=100`)).items;

/** Kế hoạch Việc khác: các loại công việc đang dùng, theo tên, trừ Thu hoạch, Ươm và Treo giống (ba việc có loại kế hoạch riêng). */
export const planOtherJobOptions = () => api<PlanJobTypeRef[]>(`${BASE}/other-job-options`);
/**
 * Ca làm việc để chọn cho kế hoạch (cả ca ngừng dùng; form chỉ hiện ca đang dùng của vùng). Máy chủ cần quyền xem phân công ở một vùng;
 * người lập kế hoạch mà không đọc được ca (403) vẫn tạo được kế hoạch, chỉ không có ô ca (như web), nên 403 trả danh sách rỗng.
 */
export async function planWorkShifts(): Promise<WorkShiftOption[]> {
  try {
    return await api<WorkShiftOption[]>("/api/work-shifts");
  } catch (e) {
    if (isApiError(e) && e.status === 403) return [];
    throw e;
  }
}

/** Tối đa 200 người mỗi lần hỏi. */
export const AVAILABILITY_LIMIT = 200;
export const planAvailability = (day: string, employeeIds: string[]) =>
  api<PlanAvailability[]>(`${BASE}/availability?date=${day}${employeeIds.slice(0, AVAILABILITY_LIMIT).map(id => `&employeeIds=${id}`).join("")}`);

export const createWorkDayPlan = (body: CreateWorkDayPlan) => api<WorkDayPlan>(BASE, { method: "POST", body });
export const updateWorkDayPlan = (id: string, body: UpdateWorkDayPlan) => api<WorkDayPlan>(`${BASE}/${id}`, { method: "PUT", body });
export const cancelWorkDayPlan = (plan: WorkDayPlan, reason: string) =>
  api<WorkDayPlan>(`${BASE}/${plan.id}/cancel`, { method: "POST", body: { reason: reason || null, rowVersion: plan.rowVersion } });
export const completeWorkDayPlan = (plan: WorkDayPlan) =>
  api<WorkDayPlan>(`${BASE}/${plan.id}/complete`, { method: "POST", body: { rowVersion: plan.rowVersion } });

/**
 * "Chốt người" (máy chủ gọi là chốt lịch): người phụ trách hoặc Chủ HTX. Kế hoạch còn thiếu người mà chưa `confirmShort` thì máy chủ trả 409 CONFIRM_SHORT kèm
 * số người thiếu (xem `shortfallOf`); hỏi lại người dùng rồi gọi lại với `confirmShort` true. Lời mời đang chờ thành "Không thành công".
 */
export const lockWorkDayPlan = (plan: WorkDayPlan, confirmShort: boolean) =>
  api<WorkDayPlan>(`${BASE}/${plan.id}/lock`, { method: "POST", body: { confirmShort, rowVersion: plan.rowVersion } });
/** "Bỏ chốt người" (máy chủ gọi là mở lại lịch) để mời hoặc xác nhận thêm người; về "Đủ người" nếu đủ, ngược lại "Chưa đủ người". */
export const unlockWorkDayPlan = (plan: WorkDayPlan) =>
  api<WorkDayPlan>(`${BASE}/${plan.id}/unlock`, { method: "POST", body: { rowVersion: plan.rowVersion } });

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
/** Chủ HTX hoặc Kế toán trả tiền một dòng thuê ngoài: máy chủ lập phiếu chi trong Sổ quỹ. */
export const payPlanOutsider = (id: string, outsiderId: string, body: PayOutsiderBody) =>
  api<WorkDayPlan>(`${BASE}/${id}/outsiders/${outsiderId}/pay`, { method: "POST", body });
