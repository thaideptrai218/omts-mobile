import type { MemberState, PlanAccountRef, PlanRaftRef, PlanStatus, PlanZoneRef } from "@/features/workforce/models/WorkDayPlan";

/** Loại việc của kế hoạch mà nhân viên được mời; `Other` là việc khác, tên việc lấy ở `jobType`. */
export type InvitationKind = "Harvest" | "Nursery" | "Seeding" | "Other";

/**
 * Một lời mời vào kế hoạch ngày làm của chính nhân viên (`api/me/work-day-invitations`, quyết định 30/11/2026): kế hoạch (việc, nơi,
 * ngày, giờ, người phụ trách) và lời mời (`state`, `deadline`, câu trả lời). `canAnswer`: lời mời còn chờ, kế hoạch còn thiếu người,
 * chưa quá hạn và chưa qua ngày làm.
 */
export type MyWorkDayInvitation = {
  planId: string;
  planCode: string;
  kind: InvitationKind;
  jobType: { id: string; name: string } | null;
  planStatus: PlanStatus;
  workDate: string;
  startsAt: string | null;
  expectedEndAt: string | null;
  zone: PlanZoneRef;
  raft: PlanRaftRef | null;
  responsible: PlanAccountRef;
  note: string | null;
  state: MemberState;
  invitedAt: string;
  deadline: string | null;
  respondedAt: string | null;
  reason: string | null;
  canAnswer: boolean;
};

/** Nhận việc (`accept` true) hoặc từ chối kèm lý do không bắt buộc. */
export type AnswerWorkDayInvitation = { accept: boolean; reason: string | null };
