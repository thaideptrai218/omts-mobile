import type { MyWorkDayInvitation } from "@/features/workforce/models/WorkDayInvitation";
import type { Label } from "@/models/UI";
import { isApiError } from "@/services/errors";
import { errorText } from "@/utils/errorText";

/*
 * Lời mời làm việc nhìn từ phía nhân viên: hạn trả lời còn bao lâu, nút nào bấm được, nhãn nói đúng lý do khi lời mời đã kết thúc.
 * Máy chủ quyết định kết quả cuối cùng (`canAnswer` là ảnh chụp lúc tải); app chỉ khóa nút khi hạn đã qua trên đồng hồ máy, để người
 * dùng không bấm vào lời mời chắc chắn bị từ chối.
 */

/** 403 của `api/me/work-day-invitations`: tài khoản chưa gắn hồ sơ nhân viên, hoặc hồ sơ đã nghỉ việc. */
export const NO_EMPLOYEE_PROFILE = "Tài khoản chưa gắn hồ sơ nhân viên, hãy báo HTX.";

/** MSG06 khi hai người cùng giành chỗ cuối: máy chủ đã tự thử lại, nên nếu vẫn gặp thì chỉ cần bấm lại. */
export const ANSWER_RETRY = "Có người vừa trả lời cùng lúc nên chưa ghi được. Bạn bấm lại một lần nữa nhé.";

/** Lỗi của màn lời mời bằng chữ dành cho nhân viên; lỗi khác dùng câu chung của app. */
export function invitationErrorText(error: unknown): string {
  if (isApiError(error) && error.status === 403) return NO_EMPLOYEE_PROFILE;
  if (isApiError(error, "MSG06")) return ANSWER_RETRY;
  return errorText(error);
}

/** Số mili giây còn lại tới hạn trả lời; null khi lời mời không có hạn (hoặc hạn không đọc được). */
export function msLeft(row: Pick<MyWorkDayInvitation, "deadline">, now: number): number | null {
  if (!row.deadline) return null;
  const at = Date.parse(row.deadline);
  return Number.isNaN(at) ? null : at - now;
}

/**
 * Trả lời được: máy chủ còn cho (`canAnswer`) và hạn chưa qua. `now` là giờ máy chủ (xem `serverNow`). `serverDecides`: màn đã tải lại
 * sau khi hạn qua, nên chỉ tin `canAnswer` của máy chủ, không khóa theo đồng hồ nữa (đồng hồ máy lệch thì máy chủ vẫn đúng).
 */
export function isAnswerable(row: Pick<MyWorkDayInvitation, "canAnswer" | "state" | "deadline">, now: number, serverDecides = false): boolean {
  if (!row.canAnswer || (row.state !== "Invited" && row.state !== "Declined")) return false;
  if (serverDecides) return true;
  const left = msLeft(row, now);
  return left === null || left > 0;
}

/** Khóa nhận biết một hạn đã được tải lại: tải lại một lần cho mỗi lời mời và mỗi hạn. */
export const deadlineKey = (row: Pick<MyWorkDayInvitation, "planId" | "deadline">) => `${row.planId}|${row.deadline ?? ""}`;

/** Lời mời mà máy chủ còn cho trả lời nhưng hạn đã qua theo đồng hồ: màn tải lại một lần để `canAnswer` của máy chủ quyết định. */
export function dueForReload(rows: MyWorkDayInvitation[], now: number, settled: ReadonlySet<string>): MyWorkDayInvitation[] {
  return rows.filter((r) => r.canAnswer && (r.state === "Invited" || r.state === "Declined") && !settled.has(deadlineKey(r)) && (msLeft(r, now) ?? 1) <= 0);
}

/** Còn lời mời trả lời được với hạn ở phía trước: chỉ khi đó màn mới cần đồng hồ chạy mỗi giây. */
export function needsTicker(rows: MyWorkDayInvitation[], now: number, settled: ReadonlySet<string>): boolean {
  return rows.some((r) => isAnswerable(r, now, settled.has(deadlineKey(r))) && (msLeft(r, now) ?? 0) > 0);
}

/** "45 giây", "12 phút", "1 giờ 5 phút": làm tròn lên để không báo "0 phút" khi còn vài giây. */
export function remainingText(ms: number): string {
  if (ms <= 0) return "0 giây";
  const seconds = Math.ceil(ms / 1000);
  if (seconds < 60) return `${seconds} giây`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} giờ ${rest} phút` : `${hours} giờ`;
}

/** Số lời mời đang chờ nhân viên trả lời (trang chủ): lời mời còn hạn, chưa trả lời. Lời mời đã từ chối mà còn đổi ý được không tính. */
export const pendingCount = (rows: MyWorkDayInvitation[], now: number) => rows.filter((r) => r.state === "Invited" && isAnswerable(r, now)).length;

/** Chữ thường chữ cái đầu để nối vào giữa câu ("Đã đủ người" → "đã đủ người"). */
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Cách vẽ một thẻ lời mời. */
export type InvitationView = {
  label: Label;
  /** Dòng đếm ngược "Còn 12 phút để trả lời" khi còn trả lời được. */
  countdown: string | null;
  /** Nút "Nhận việc" (hoặc "Đổi ý: Nhận việc" với lời mời đã từ chối) bấm được. */
  canAccept: boolean;
  acceptText: string;
  /** Nút "Từ chối": chỉ khi lời mời còn chờ. */
  canDecline: boolean;
};

const ENDED = (text: string): Label => ({ text, tone: "neutral" });

/** Trả lời sau hạn: máy chủ ghi giờ trả lời muộn hơn hạn (giờ trả lời không có thì không đoán). */
const answeredLate = (row: MyWorkDayInvitation) => {
  const at = row.respondedAt ? Date.parse(row.respondedAt) : NaN;
  const deadline = row.deadline ? Date.parse(row.deadline) : NaN;
  return !Number.isNaN(at) && !Number.isNaN(deadline) && at > deadline;
};

/** Lý do lời mời không còn trả lời được, nói đúng như người phụ trách và kế hoạch đang ở. */
function endedLabel(row: MyWorkDayInvitation, now: number): Label {
  if (row.planStatus === "Cancelled") return ENDED("Kế hoạch đã hủy");
  if (row.planStatus === "Completed") return ENDED("Kế hoạch đã xong");
  // Hạn của chính bạn đã qua, đã được ghi là hết hạn, hoặc bạn trả lời sau hạn: không đổ lỗi cho kế hoạch.
  const left = msLeft(row, now);
  if (row.state === "Expired" || (row.state === "Invited" && left !== null && left <= 0) || (row.state === "Unsuccessful" && answeredLate(row))) return ENDED("Hết hạn");
  if (row.planStatus === "Locked") return ENDED("Lịch đã chốt");
  if (row.planStatus === "Ready") return ENDED("Đã đủ người");
  if (row.planStatus === "InProgress") return ENDED("Kế hoạch đang làm");
  if (left !== null && left <= 0) return ENDED("Hết hạn");
  return ENDED(row.state === "Invited" ? "Hết hạn" : "Không thành công");
}

export function invitationView(row: MyWorkDayInvitation, now: number, serverDecides = false): InvitationView {
  const answerable = isAnswerable(row, now, serverDecides);
  const left = msLeft(row, now);
  const countdown = answerable && left !== null && left > 0 ? `Còn ${remainingText(left)} để trả lời` : null;
  const none = { countdown: null, canAccept: false, acceptText: "Nhận việc", canDecline: false };

  if (row.planStatus === "Cancelled") return { ...none, label: ENDED("Kế hoạch đã hủy") };
  switch (row.state) {
    case "Invited":
      return answerable
        ? { label: { text: "Chờ bạn trả lời", tone: "warning" }, countdown, canAccept: true, acceptText: "Nhận việc", canDecline: true }
        : { ...none, label: endedLabel(row, now) };
    case "Declined":
      return answerable
        ? {
            label: { text: left !== null && left > 0 ? `Đã từ chối · còn hạn ${remainingText(left)}` : "Đã từ chối", tone: "danger" },
            countdown: null,
            canAccept: true,
            acceptText: "Đổi ý: Nhận việc",
            canDecline: false,
          }
        : { ...none, label: { text: "Bạn đã từ chối", tone: "danger" } };
    case "Accepted":
      return { ...none, label: { text: "Bạn đã nhận việc", tone: "success" } };
    case "ConfirmedOnBehalf":
      return { ...none, label: { text: "Đã được xác nhận", tone: "success" } };
    default:
      return { ...none, label: endedLabel(row, now) };
  }
}

/** Câu báo sau khi gửi câu trả lời, theo trạng thái máy chủ trả về (máy chủ quyết định, app không tự đoán). */
export function answeredText(row: MyWorkDayInvitation, now: number): string {
  if (row.state === "Accepted") return `Đã nhận việc kế hoạch ${row.planCode}. Người phụ trách đã được báo.`;
  if (row.state === "Declined") return `Đã từ chối kế hoạch ${row.planCode}. Bạn vẫn đổi ý nhận việc được khi còn hạn.`;
  if (row.state === "ConfirmedOnBehalf") return `Người phụ trách đã xác nhận bạn vào kế hoạch ${row.planCode}.`;
  return `Chưa nhận được việc kế hoạch ${row.planCode}: ${lowerFirst(invitationView(row, now).label.text)}.`;
}

/** Giải thích khi bấm thông báo mở lời mời mà kế hoạch không còn trong danh sách. */
export const PLAN_NOT_LISTED =
  "Lời mời của kế hoạch này không còn trong danh sách: bạn đã được gỡ khỏi kế hoạch, kế hoạch đã hủy hoặc ngày làm đã qua. Cần biết thêm thì hỏi người phụ trách kế hoạch.";

/** Lời mời đứng đầu danh sách: lời mời của thông báo vừa bấm, rồi lời mời chờ trả lời, rồi lời mời đã từ chối còn đổi ý được, rồi phần còn lại. */
export function invitationRank(row: MyWorkDayInvitation, focus: string | null, now: number, serverDecides = false): number {
  if (row.planId === focus) return 0;
  if (!isAnswerable(row, now, serverDecides)) return 3;
  return row.state === "Invited" ? 1 : 2;
}
