import type { AnswerWorkDayInvitation, MyWorkDayInvitation } from "@/features/workforce/models/WorkDayInvitation";
import { api } from "@/services/httpClient";

const BASE = "/api/me/work-day-invitations";

/** Lời mời của hồ sơ nhân viên gắn với tài khoản đang đăng nhập, kế hoạch từ hôm nay trở đi; tài khoản không có hồ sơ nhân viên bị từ chối (403). */
export const myWorkDayInvitations = () => api<MyWorkDayInvitation[]>(BASE);

/**
 * Trả lời lời mời của kế hoạch `planId`. Máy chủ trả lời mời sau khi trả lời: Đã nhận, Từ chối, hoặc Không thành công khi kế hoạch vừa đủ người
 * hay đã quá hạn trả lời. Gửi lại cùng câu trả lời không đổi gì.
 */
export const answerWorkDayInvitation = (planId: string, body: AnswerWorkDayInvitation) =>
  api<MyWorkDayInvitation>(`${BASE}/${planId}/response`, { method: "POST", body });
