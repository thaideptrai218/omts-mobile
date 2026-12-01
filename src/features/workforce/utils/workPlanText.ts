import type { MemberState, PlanKind, PlanStatus, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import type { Label } from "@/models/UI";
import { clock } from "@/features/workforce/utils/workText";
import { isApiError } from "@/services/errors";
import { date } from "@/utils/format";

export const KIND_TEXT: Record<PlanKind, string> = { Harvest: "Thu hoạch", Nursery: "Ươm giống", Seeding: "Thả giống" };

const STATUS: Record<PlanStatus, Label> = {
  Staffing: { text: "Chưa đủ người", tone: "warning" },
  Ready: { text: "Đủ người", tone: "success" },
  Locked: { text: "Đã chốt", tone: "success" },
  InProgress: { text: "Đang làm", tone: "success" },
  Completed: { text: "Hoàn thành", tone: "neutral" },
  Cancelled: { text: "Đã hủy", tone: "danger" },
};
export const planStatus = (status: PlanStatus): Label => STATUS[status];

const MEMBER: Record<MemberState, Label> = {
  Invited: { text: "Đã mời", tone: "warning" },
  Accepted: { text: "Đã nhận", tone: "success" },
  ConfirmedOnBehalf: { text: "Xác nhận thay", tone: "success" },
  Declined: { text: "Từ chối", tone: "danger" },
  Expired: { text: "Hết hạn", tone: "neutral" },
  Unsuccessful: { text: "Không thành công", tone: "neutral" },
};
export const memberState = (state: MemberState): Label => MEMBER[state];

/** Người đã xác nhận: được tính vào số người và có phân công trong ngày. */
export const isConfirmed = (state: MemberState) => state === "Accepted" || state === "ConfirmedOnBehalf";

/** Người đang chờ trả lời hoặc đã không đến được kế hoạch: Chủ HTX hay Quản lý vùng xác nhận thay được. */
export const canConfirmOnBehalf = (state: MemberState) => state === "Invited" || state === "Declined" || state === "Expired" || state === "Unsuccessful";

/** Kế hoạch còn thao tác về người được: chưa xong và chưa hủy. */
export const isOpenPlan = (plan: Pick<WorkDayPlan, "status">) => plan.status !== "Completed" && plan.status !== "Cancelled";

/** "bè B01" hoặc "vùng Khu 1" với ươm giống. */
export const planPlace = (plan: Pick<WorkDayPlan, "raft" | "zone">) => (plan.raft ? `bè ${plan.raft.code}` : `vùng ${plan.zone.name}`);

/** "27/10/2026 06:40": ngày trước, giờ sau. */
export const dayTime = (value: string | null | undefined) => (value ? `${date(value)} ${clock(value)}` : "—");

/** "06:40 – 11:00" hoặc "06:40" hoặc "Chưa có giờ". */
export function planHours(plan: Pick<WorkDayPlan, "startsAt" | "expectedEndAt">) {
  if (!plan.startsAt) return "Chưa có giờ";
  return plan.expectedEndAt ? `${clock(plan.startsAt)} – ${clock(plan.expectedEndAt)}` : clock(plan.startsAt);
}

/** "3/5 người" trong danh sách. */
export const peopleText = (plan: Pick<WorkDayPlan, "staffing">) => `${plan.staffing.present}/${plan.staffing.required} người`;

/** Màn Hôm nay với ngày và kế hoạch đang xem nằm trên đường dẫn, để quay lại từ màn khác về đúng chỗ. */
export const workPlansPath = (day: string, plan?: string | null) => `/manage/work-plans?date=${day}${plan ? `&plan=${plan}` : ""}`;

/**
 * Số người còn thiếu khi máy chủ từ chối chốt lịch vì thiếu người (409 CONFIRM_SHORT), để hỏi "Còn thiếu n người, vẫn chốt?".
 * Null với mọi lỗi khác.
 */
export function shortfallOf(error: unknown): number | null {
  if (!isApiError(error) || error.status !== 409 || error.details.reasonCode !== "CONFIRM_SHORT") return null;
  const missing = error.details.missing;
  return typeof missing === "number" && missing > 0 ? missing : null;
}

/**
 * Câu cảnh báo thiếu người trên chi tiết kế hoạch, dựng từ `staffing.warning` của máy chủ ("Thiếu 2 người", có thể kèm dấu chấm cuối).
 * Chỉ backend mới gửi cảnh báo; backend cũ không có thì hàm không được gọi (màn giữ câu cũ về chưa đủ người).
 */
export const staffingNotice = (warning: string) =>
  `${warning.trim().replace(/[.\s]+$/, "")}. Chỉ là cảnh báo: vẫn chấm công và ghi nhận được. Mời thêm người, thêm người thuê ngoài hoặc giảm số người cần nếu muốn đủ người.`;

/** Backend có bước chốt lịch (gửi `allowed.canLock` hoặc `canUnlock`): màn mới dùng các câu về chốt lịch; backend cũ giữ câu cũ. */
export const supportsLocking = (plan: Pick<WorkDayPlan, "allowed">) => plan.allowed.canLock !== undefined || plan.allowed.canUnlock !== undefined;

/** Mã QR điểm danh và điểm danh hộ chỉ mở sau khi chốt lịch. */
export const attendanceOpen = (plan: Pick<WorkDayPlan, "status">) => plan.status === "Locked" || plan.status === "InProgress";

/**
 * Số phút còn lại tới giờ bắt đầu của kế hoạch, làm tròn xuống (0 khi còn dưới một phút); null khi chưa có giờ bắt đầu hoặc đã qua giờ đó.
 * Máy chủ cắt hạn trả lời của lời mời về giờ bắt đầu, nên app dùng số này để báo hạn thực.
 */
export function minutesUntilStart(plan: Pick<WorkDayPlan, "startsAt">, now: number): number | null {
  if (!plan.startsAt) return null;
  const ms = new Date(plan.startsAt).getTime() - now;
  return ms > 0 ? Math.floor(ms / 60000) : null;
}

/**
 * Kế hoạch cần chốt khi máy chủ từ chối một thao tác chấm công vì lịch chưa chốt (409 PLAN_NOT_LOCKED kèm `planId`, `planCode`).
 * Null với mọi lỗi khác; `planId` null khi máy chủ không nói rõ kế hoạch nào (ví dụ giao KHT có nhiều kế hoạch).
 */
export function notLockedPlan(error: unknown): { planId: string | null; planCode: string | null } | null {
  if (!isApiError(error) || error.status !== 409 || error.details.reasonCode !== "PLAN_NOT_LOCKED") return null;
  const text = (value: unknown) => (typeof value === "string" && value ? value : null);
  return { planId: text(error.details.planId) ?? text(error.details.workDayPlanId), planCode: text(error.details.planCode) ?? text(error.details.workDayPlanCode) };
}
