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

/** Cảnh báo thiếu người của máy chủ; backend cũ chưa gửi thì tự dựng từ số người đã đếm. Null khi đủ người hoặc kế hoạch đã đóng. */
export function staffingWarning(plan: Pick<WorkDayPlan, "status" | "staffing">): string | null {
  if (plan.status === "Completed" || plan.status === "Cancelled") return null;
  if (plan.staffing.warning !== undefined) return plan.staffing.warning;
  return plan.staffing.missing > 0 ? `Thiếu ${plan.staffing.missing} người` : null;
}

/** Mã QR điểm danh và điểm danh hộ chỉ mở sau khi chốt lịch. */
export const attendanceOpen = (plan: Pick<WorkDayPlan, "status">) => plan.status === "Locked" || plan.status === "InProgress";

/**
 * Số phút còn lại tới giờ bắt đầu của kế hoạch, làm tròn xuống; null khi chưa có giờ bắt đầu hoặc đã qua giờ đó. Máy chủ cắt hạn trả lời
 * của lời mời về giờ bắt đầu, nên app dùng số này để báo hạn thực.
 */
export function minutesUntilStart(plan: Pick<WorkDayPlan, "startsAt">, now: number): number | null {
  if (!plan.startsAt) return null;
  const left = Math.floor((new Date(plan.startsAt).getTime() - now) / 60000);
  return left > 0 ? left : null;
}

/** Chữ trên nút ghi nhận khi kế hoạch chưa chốt lịch. */
export const RECORD_LOCK_TEXT = "Chốt lịch trước";

/** Chữ trên nút ghi nhận khi chưa đến ngày làm của kế hoạch. */
export const RECORD_NOT_YET_TEXT = "Chưa đến ngày làm";

/** Ghi nhận từ kế hoạch được ngay (`open`), phải chốt lịch trước (`needsLock`), hay chưa đến ngày làm (`notYet`). */
export type RecordGate = "open" | "needsLock" | "notYet";

/**
 * Máy chủ chỉ cho ghi nhận từ kế hoạch (thả giống, thu hoạch, ươm giống) vào đúng ngày làm: ngày làm sau hôm nay thì từ chối PLAN_NOT_RUNNING
 * "chưa đến ngày"; hôm nay mà kế hoạch còn Chưa đủ người hoặc Đủ người thì từ chối PLAN_NOT_LOCKED. Chỉ áp dụng khi máy chủ có chốt lịch
 * (có `canLock` hoặc `canUnlock`): backend cũ không gửi, ghi nhận như trước. `today` là ngày yyyy-MM-dd theo giờ Việt Nam; `workDate` có thể kèm giờ.
 */
export function recordGate(plan: Pick<WorkDayPlan, "status" | "workDate" | "allowed">, today: string): RecordGate {
  if (plan.allowed.canLock === undefined && plan.allowed.canUnlock === undefined) return "open";
  if (plan.status !== "Staffing" && plan.status !== "Ready" && plan.status !== "Locked") return "open";
  const day = plan.workDate.slice(0, 10);
  if (day > today) return "notYet";
  return day === today && plan.status !== "Locked" ? "needsLock" : "open";
}

/** Người dùng không chốt được lịch (`canLock` false): nhờ người phụ trách. `canLock` chưa biết (không tải được kế hoạch) thì vẫn thử chốt. */
export const canLockPlan = (plan: Pick<WorkDayPlan, "allowed"> | null | undefined) => plan?.allowed.canLock !== false;

/** "Nhờ người phụ trách Nguyễn Văn A chốt lịch." */
export const askResponsibleText = (plan: Pick<WorkDayPlan, "responsible"> | null | undefined) =>
  `Nhờ người phụ trách${plan?.responsible.name ? ` ${plan.responsible.name}` : ""} chốt lịch.`;

/** Câu giải thích dưới nút ghi nhận khi chưa ghi được (`action` như "ghi phiên thả giống"): chưa đến ngày, chưa chốt lịch, hoặc nhờ người phụ trách chốt. */
export function recordGateHint(plan: Pick<WorkDayPlan, "code" | "workDate" | "allowed" | "responsible">, gate: Exclude<RecordGate, "open">, action: string): string {
  if (gate === "notYet") return `Kế hoạch ${plan.code} làm ngày ${date(plan.workDate)}. Chưa đến ngày làm nên chưa ${action} được.`;
  return canLockPlan(plan)
    ? `Kế hoạch ${plan.code} chưa chốt lịch. Hãy chốt lịch trước rồi ${action}.`
    : `Kế hoạch ${plan.code} chưa chốt lịch. ${askResponsibleText(plan)}`;
}

/** Kế hoạch cần chốt lịch mà máy chủ nêu trong lỗi PLAN_NOT_LOCKED, kèm câu tiếng Việt của máy chủ. */
export type PlanLockRequest = { planId: string; planCode: string; sentence: string };

const PLAN_NOT_LOCKED_SENTENCE = "Kế hoạch chưa chốt lịch nên chưa ghi nhận được. Hãy chốt lịch trước.";
const VIETNAMESE_SENTENCE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

/** Đọc lỗi 409 PLAN_NOT_LOCKED của lúc ghi nhận; null với mọi lỗi khác hoặc khi lỗi không nêu kế hoạch. */
export function planLockRequestOf(error: unknown): PlanLockRequest | null {
  if (!isApiError(error) || error.status !== 409 || error.details.reasonCode !== "PLAN_NOT_LOCKED") return null;
  const { planId, planCode, detail } = error.details;
  if (typeof planId !== "string" || !planId) return null;
  const sentence = typeof detail === "string" && VIETNAMESE_SENTENCE.test(detail) ? detail : PLAN_NOT_LOCKED_SENTENCE;
  return { planId, planCode: typeof planCode === "string" ? planCode : "", sentence };
}
