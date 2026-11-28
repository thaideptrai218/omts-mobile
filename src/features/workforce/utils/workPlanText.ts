import type { MemberState, PlanKind, PlanStatus, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import type { Label } from "@/models/UI";
import { clock } from "@/features/workforce/utils/workText";
import { date } from "@/utils/format";

export const KIND_TEXT: Record<PlanKind, string> = { Harvest: "Thu hoạch", Nursery: "Ươm giống", Seeding: "Thả giống" };

const STATUS: Record<PlanStatus, Label> = {
  Staffing: { text: "Chưa đủ người", tone: "warning" },
  Ready: { text: "Đủ người", tone: "success" },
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
