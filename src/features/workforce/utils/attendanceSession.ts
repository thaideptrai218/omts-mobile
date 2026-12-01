import type { AttendanceSession, RefusedScan, ScannedPerson } from "@/features/workforce/models/AttendanceSession";
import type { PlanAttendanceAction, PlanMember, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { attendanceOpen, isConfirmed } from "@/features/workforce/utils/workPlanText";

/** Xin mã mới sớm hơn hạn vài giây, để người quét không cầm mã vừa hết hạn. */
export const CODE_EARLY_MS = 3000;
/** Hỏi lại phiên (người đã quét, lần bị từ chối, mã mới) mỗi chừng này khi màn QR đang mở. */
export const POLL_MS = 5000;
/** Không hỏi máy chủ dày hơn mức này, dù cấu hình thế nào: mỗi nhân viên và mỗi phiên đang mở đều hỏi liên tục. */
export const MIN_POLL_MS = 3000;
/** Một phiên dài tối đa 4 giờ kể từ lúc mở; gia hạn không vượt quá mức này. */
export const MAX_SESSION_MS = 4 * 60 * 60 * 1000;

/** Mã đang vẽ trên màn hình: hình QR và thời điểm hết hạn tính theo đồng hồ máy từ lúc nhận (không tin đồng hồ máy lệch với máy chủ). */
export type ShownCode = { image: string; code: string; until: number; lifetimeMs: number };

/** "05:07", "239:59": phút và giây còn lại, phút không giới hạn ở 59 vì phiên dài tới 4 giờ. */
export function countdownText(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(seconds / 60);
  return `${String(m).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Phần còn lại của mã từ 1 xuống 0, cho vòng đếm ngược. */
export function ringFraction(until: number, lifetimeMs: number, now: number): number {
  if (lifetimeMs <= 0) return 0;
  return Math.min(1, Math.max(0, (until - now) / lifetimeMs));
}

/** Đã đến lúc thay mã đang hiện bằng mã mới hơn: chưa có mã, hoặc mã sắp hết hạn trong `earlyMs`. */
export function shouldReplaceCode(shown: Pick<ShownCode, "until"> | null, now: number, earlyMs: number = CODE_EARLY_MS): boolean {
  return !shown || shown.until - earlyMs <= now;
}

/** Chu kỳ hỏi phiên, không dưới `MIN_POLL_MS`. */
export const clampPollMs = (ms: number) => Math.max(MIN_POLL_MS, ms);

/** Phiên đã hết giờ mà chưa ai đóng (máy chủ vẫn trả về): không còn quét được, nên "Mở mã" mở phiên mới thay vì vào màn của phiên chết. */
export const isEndedSession = (session: Pick<AttendanceSession, "isOpen" | "closedAt">) => !session.isOpen && !session.closedAt;

/**
 * Lúc mã đang hiện hết dùng được, theo đồng hồ máy: sớm hơn của hai mốc, hạn của mã đổi sang giờ máy (`expiresAt` trừ `offsetMs` chênh lệch với máy chủ)
 * và `lifetime` giây kể từ lúc nhận. Không cộng thời gian châm chước của máy chủ: mã đã quá hạn mà còn hiện thì người quét bị ghi một lần từ chối.
 */
export function codeDeadline(code: { expiresAt: string; lifetimeSeconds: number }, offsetMs: number, receivedAt: number): number {
  const byLifetime = receivedAt + code.lifetimeSeconds * 1000;
  const expires = Date.parse(code.expiresAt);
  return Number.isNaN(expires) ? byLifetime : Math.min(byLifetime, expires - offsetMs);
}

export type SessionState = "open" | "ended" | "closed";

/**
 * Phiên đang mở, đã hết giờ mà chưa đóng (gia hạn hoặc đóng được), hoặc đã đóng (kể cả đóng ở nơi khác: máy chủ không còn phiên nữa, `gone`).
 * Chỉ máy chủ quyết định: mở khi `isOpen` và còn mã (`hasCode`); đồng hồ máy không tham gia, vì máy có thể lệch giờ.
 */
export function sessionState(session: Pick<AttendanceSession, "isOpen" | "closedAt">, hasCode: boolean, gone = false): SessionState {
  if (gone || session.closedAt) return "closed";
  return session.isOpen && hasCode ? "open" : "ended";
}

/**
 * Chênh lệch giữa đồng hồ máy chủ và đồng hồ máy, mili giây (máy chủ trừ máy), tính từ mã vừa nhận: mã được cấp lúc `expiresAt - lifetime`, và ta nhận nó lúc `receivedAt`.
 * Chỉ để đếm ngược "Phiên còn mm:ss" cho đúng giờ máy chủ; 0 khi chưa có mã.
 */
export function serverOffsetMs(code: { expiresAt: string; lifetimeSeconds: number } | null, receivedAt: number): number {
  if (!code) return 0;
  const issued = Date.parse(code.expiresAt) - code.lifetimeSeconds * 1000;
  return Number.isNaN(issued) ? 0 : issued - receivedAt;
}

/** Mili giây còn lại của phiên theo giờ máy chủ (`offsetMs` từ `serverOffsetMs`); 0 khi đã hết giờ hoặc đã đóng. */
export function sessionRemainingMs(session: Pick<AttendanceSession, "closedAt" | "expiresAt">, now: number, offsetMs = 0): number {
  if (session.closedAt) return 0;
  return Math.max(0, Date.parse(session.expiresAt) - (now + offsetMs));
}

/**
 * Còn gia hạn được: phiên chưa đóng và máy chủ cho (`canExtend`). Backend cũ không gửi `canExtend` thì tự tính: giờ hết hạn hiện tại chưa chạm mức
 * 4 giờ kể từ lúc mở (máy chủ vẫn là nơi quyết định cuối cùng: SESSION_TOO_LONG).
 */
export function canExtendSession(session: Pick<AttendanceSession, "closedAt" | "openedAt" | "expiresAt" | "canExtend">): boolean {
  if (session.closedAt) return false;
  if (typeof session.canExtend === "boolean") return session.canExtend;
  return Date.parse(session.expiresAt) < Date.parse(session.openedAt) + MAX_SESSION_MS;
}

/**
 * Một lần hỏi phiên chỉ được áp dụng khi nó là lần hỏi mới nhất và không có gia hạn hay đóng nào chạy xen vào: lần hỏi bắt đầu trước khi gia hạn xong có thể
 * trả giờ hết hạn cũ, ghi đè giờ mới.
 */
export function shouldApplyPoll(p: { pollId: number; latestPollId: number; epochAtStart: number; epochNow: number }): boolean {
  return p.pollId === p.latestPollId && p.epochAtStart === p.epochNow;
}

/** "Đã quét 3/5". */
export const scannedText = (session: Pick<AttendanceSession, "scannedCount" | "memberCount">) => `Đã quét ${session.scannedCount}/${session.memberCount}`;

/** "cách 35 m", hoặc "không có vị trí" khi lần quét không lấy được vị trí (không viết "cách không có vị trí"). */
export const distanceLabel = (meters: number | null | undefined) => (meters === null || meters === undefined ? "không có vị trí" : `cách ${distanceText(meters)}`);

/** "35 m", "1,2 km", hoặc "không có vị trí" khi lần quét không lấy được vị trí. */
export function distanceText(meters: number | null | undefined): string {
  if (meters === null || meters === undefined) return "không có vị trí";
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
}

/** Đã có giờ của chiều này trong kế hoạch (quét hoặc ghi tay). */
export const hasTime = (member: Pick<PlanMember, "checkInAt" | "checkOutAt">, action: PlanAttendanceAction) => !!(action === "CheckIn" ? member.checkInAt : member.checkOutAt);

/** Người đã xác nhận mà chưa quét và chưa có giờ của chiều này: hiện ở "Chưa quét" để ghi tay. */
export function pendingMembers(plan: Pick<WorkDayPlan, "members">, scanned: Pick<ScannedPerson, "employeeId">[], action: PlanAttendanceAction): PlanMember[] {
  const done = new Set(scanned.map((s) => s.employeeId));
  return (plan.members ?? []).filter((m) => isConfirmed(m.state) && m.assignmentId && !done.has(m.employeeId) && !hasTime(m, action));
}

/** Người này từng bị từ chối khi quét trong phiên: ghi tay thì bắt buộc nhập lý do. */
export const wasRefused = (refused: Pick<RefusedScan, "employeeId">[], employeeId: string) => refused.some((r) => r.employeeId === employeeId);

/** Mở được mã điểm danh: kế hoạch đã chốt hoặc đang làm, và hôm nay là ngày làm. */
export const canOpenSession = (plan: Pick<WorkDayPlan, "status" | "workDate" | "allowed">, today: string) =>
  !!plan.allowed.canTakeAttendance && attendanceOpen(plan) && plan.workDate === today;
