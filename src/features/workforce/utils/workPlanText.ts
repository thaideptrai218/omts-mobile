import type {
  MemberState, NurseryAction, PlanKind, PlanNursingBatch, PlanSeedingBatch, PlanSeedingRaft, PlanSeedLotOption, PlanShiftRef, PlanStatus, WorkDayPlan,
} from "@/features/workforce/models/WorkDayPlan";
import type { WorkShiftOption } from "@/features/workforce/models/WorkShift";
import type { Label } from "@/models/UI";
import { MESSAGES } from "@/constants/messages";
import { clock } from "@/features/workforce/utils/workText";
import { isApiError } from "@/services/errors";
import { errorText, lockStepWording } from "@/utils/errorText";
import { date, num, parseNumber } from "@/utils/format";

export const KIND_TEXT: Record<PlanKind, string> = { Harvest: "Thu hoạch", Nursery: "Ươm giống", Seeding: "Thả giống", Other: "Việc khác" };

/** Tên việc của kế hoạch trong danh sách và tiêu đề: Việc khác gọi theo loại công việc của nó (như lời mời của nhân viên). */
export const planKindText = (plan: Pick<WorkDayPlan, "kind" | "jobType">) =>
  plan.kind === "Other" ? plan.jobType?.name ?? KIND_TEXT.Other : KIND_TEXT[plan.kind];

/** Ba việc của kế hoạch Ươm giống, cùng chữ với web. */
export const NURSERY_ACTION_TEXT: Record<NurseryAction, string> = { Start: "Bắt đầu mẻ ươm mới", Care: "Chăm sóc đợt ươm", Complete: "Hoàn tất ươm" };
/** Một dòng giải thích dưới lựa chọn việc ươm. */
export const NURSERY_ACTION_HINT: Record<NurseryAction, string> = {
  Start: "Lấy giống từ một lô trong kho để bắt đầu một mẻ ươm mới. Mẻ ươm được tạo khi ghi nhận.",
  Care: "Chỉ nhân công, không ghi nhận gì. Chọn đợt ươm đang chạy; xong việc thì bấm “Hoàn thành kế hoạch”.",
  Complete: "Chọn đợt ươm đang chạy; ghi số mảnh còn sống để hoàn tất đợt ươm.",
};

/** Một dòng giải thích dưới ô loại công việc của Việc khác. */
export const OTHER_JOB_HINT = "Tiền công theo ca của người làm tính theo loại công việc này. Việc khác không có ghi nhận: làm xong thì bấm “Hoàn thành kế hoạch”.";

/** Số lượng lớn nhất máy chủ nhận cho số lượng dự kiến (như số lượng của phiếu nhập). */
const MAX_EXPECTED_QUANTITY = 1_000_000_000;

/** Số lượng dự kiến đã gõ ("1.500", "12,5"): lớn hơn 0, tối đa 2 chữ số thập phân như máy chủ nhận; null khi không đọc được. */
export function expectedQuantityOf(text: string): number | null {
  const value = parseNumber(text);
  if (value === null || value <= 0 || value > MAX_EXPECTED_QUANTITY) return null;
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-6 ? value : null;
}

/** Số điền sẵn vào ô số lượng khi chọn nguồn: phần còn lại, bỏ phần lẻ quá 2 chữ số để máy chủ nhận được. */
export const quantityDraft = (available: number) => num(Math.floor(available * 100 + 1e-6) / 100);

/**
 * Vì sao bè chưa nhận được kế hoạch Thả giống từ đợt ươm đang chọn: máy chủ nói bè không thả được (câu của máy chủ), hoặc chu kỳ đang mở
 * của bè nuôi loại hàu khác đợt ươm ("Đang nuôi Hàu sữa"). Undefined khi bè chọn được.
 */
export function raftBlock(raft: PlanSeedingRaft, batchKindId: string | null | undefined): string | undefined {
  if (!raft.canSeed) return raft.reason ?? "Chưa thả giống được";
  if (batchKindId && raft.cycleProductId && raft.cycleProductId !== batchKindId) return `Đang nuôi ${raft.cycleProductName ?? "loại hàu khác"}`;
  return undefined;
}

/** Đợt ươm thả được cho bè: bè có chu kỳ mở chỉ nhận đợt ươm cùng loại hàu; bè chưa có chu kỳ (hoặc chưa chọn bè) nhận đợt nào cũng được. */
export const batchesForRaft = (batches: PlanSeedingBatch[], raft: PlanSeedingRaft | undefined) =>
  batches.filter(b => !raft?.cycleProductId || !b.kindProductId || b.kindProductId === raft.cycleProductId);

/** "UG0012 · Hàu sữa · xong 05/12/2026 · còn 12.000 mảnh". */
export const seedingBatchText = (b: Pick<PlanSeedingBatch, "code" | "kindName" | "readyOn" | "available">) =>
  `${b.code}${b.kindName ? ` · ${b.kindName}` : ""}${b.readyOn ? ` · xong ${date(b.readyOn)}` : ""} · còn ${num(b.available, "mảnh")}`;

/** "PN000123-1 · Giống hàu sữa · còn 20.000 con". */
export const seedLotText = (lot: Pick<PlanSeedLotOption, "code" | "itemName" | "available" | "unit">) =>
  `${lot.code}${lot.itemName ? ` · ${lot.itemName}` : ""} · còn ${num(lot.available, lot.unit || "mảnh")}`;

/** "UG0012 · Hàu sữa · ươm từ 01/12/2026". */
export const nursingBatchText = (b: Pick<PlanNursingBatch, "code" | "productName" | "itemName" | "startDate">) =>
  `${b.code}${b.productName || b.itemName ? ` · ${b.productName || b.itemName}` : ""} · ươm từ ${date(b.startDate)}`;

/** Câu của app và việc nên làm tiếp cho từng lý do máy chủ từ chối nguồn giống của kế hoạch (409 MSG-GEN-09, `reasonCode`). */
const SOURCE_REFUSAL: Record<string, { text: string; next: string }> = {
  NO_SEED_LOT: { text: "Bè này chưa có giống để thả: vùng chưa có đợt ươm đã xong còn giống cùng loại hàu với bè.", next: "Chọn bè khác hoặc ươm giống trước." },
  NO_FREE_LANE: { text: "Bè này không còn làn nào để thả giống.", next: "Chọn bè khác." },
  BATCH_SHORT: { text: "Số lượng dự kiến vượt quá số mảnh đợt ươm còn lại sau phần các kế hoạch thả giống khác đang giữ.", next: "Giảm số lượng hoặc chọn đợt ươm khác." },
  BATCH_OTHER_KIND: { text: "Đợt ươm khác loại hàu với chu kỳ đang nuôi trên bè; bè chỉ nhận giống cùng loại hàu.", next: "Chọn đợt ươm khác hoặc bè khác." },
  BATCH_OTHER_ZONE: { text: "Đợt ươm không thuộc vùng của bè.", next: "Chọn đợt ươm cùng vùng với bè." },
  BATCH_NOT_READY: { text: "Đợt ươm chưa ươm xong nên chưa lấy giống để thả được.", next: "Chọn đợt ươm đã xong." },
  BATCH_EMPTY: { text: "Đợt ươm đã hết giống hoặc đã đóng.", next: "Chọn đợt ươm khác." },
  SEED_LOT_EMPTY: { text: "Lô giống đã hết hàng trong kho.", next: "Chọn lô giống khác." },
  SEED_LOT_SHORT: { text: "Số lượng dự kiến vượt quá phần lô giống còn lại sau phần các kế hoạch ươm khác đang giữ.", next: "Giảm số lượng hoặc chọn lô khác." },
};

/** Lý do từ chối nguồn giống mà màn tạo kế hoạch nên tải lại lựa chọn (số còn lại hoặc bè đã đổi); null với lỗi khác. */
export function sourceRefusalOf(error: unknown): string | null {
  if (!isApiError(error) || error.status !== 409) return null;
  const code = String(error.details.reasonCode ?? "");
  return code in SOURCE_REFUSAL ? code : null;
}

/** Trường sai (MSG01) riêng của form tạo kế hoạch; tên trường khác dùng câu chung của app. */
const PLAN_FORM_FIELD: Record<string, string> = {
  "Nursery action": "Công việc ươm",
  "Nursery batch": "Đợt ươm (phải là đợt đang ươm của vùng đã chọn)",
  "Source nursery batch": "Đợt ươm nguồn",
  "Source seed lot": "Lô giống nguồn",
  "Expected quantity": "Số lượng dự kiến (lớn hơn 0, tối đa 2 chữ số thập phân)",
  // Việc khác: loại công việc đang dùng, không phải ba việc có loại kế hoạch riêng; bè (không bắt buộc) phải thuộc vùng đã chọn.
  "Job type": "Loại công việc (phải đang dùng, không phải Thu hoạch, Ươm giống hay Thả giống)",
  Raft: "Bè (phải là bè đang dùng của vùng đã chọn)",
  "Work shift": "Ca làm việc (phải đang dùng và áp dụng cho vùng đã chọn)",
};

/** Trường máy chủ báo sai (400 MSG01) khi tạo kế hoạch, để form tải lại danh sách của ô đó; null với lỗi khác. */
export function invalidPlanField(error: unknown): string | null {
  return isApiError(error, "MSG01") && typeof error.details.field === "string" ? error.details.field : null;
}

/**
 * Lỗi khi tạo kế hoạch ngày làm: lý do từ chối nguồn giống thì hiện câu tiếng Việt của máy chủ (có mã đợt ươm, mã lô và số còn lại) kèm việc
 * nên làm; máy chủ cũ gửi tiếng Anh thì dùng câu của app. Trường nguồn giống sai có tên riêng; lỗi khác dùng câu chung.
 */
export function planFormErrorText(error: unknown): string {
  const code = sourceRefusalOf(error);
  if (code && isApiError(error)) {
    const { text, next } = SOURCE_REFUSAL[code];
    return `${VIETNAMESE_SENTENCE.test(error.message) ? error.message : text} ${next}`;
  }
  if (isApiError(error, "MSG01")) {
    const field = PLAN_FORM_FIELD[String(error.details.field ?? "")];
    if (field) return MESSAGES.MSG01(field);
  }
  return errorText(error);
}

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

/** Ngày sau một ngày "yyyy-MM-dd": ca qua đêm xong vào ngày hôm sau. */
export function nextDay(day: string): string {
  const value = new Date(`${day}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
}

/** Ngày cách một ngày "yyyy-MM-dd" một số ngày (âm là lùi lại). */
export function shiftDay(day: string, days: number): string {
  const value = new Date(`${day}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Đội làm việc của kế hoạch: tên những người đã xác nhận và số người thuê ngoài; null khi chưa có ai. */
export function crewText(plan: Pick<WorkDayPlan, "members" | "staffing">): string | null {
  const names = (plan.members ?? []).filter((m) => isConfirmed(m.state)).map((m) => m.name);
  if (plan.staffing.outsiders > 0) names.push(`${plan.staffing.outsiders} người thuê ngoài`);
  return names.length ? names.join(", ") : null;
}

/** Ca chọn được cho kế hoạch ở vùng này (như web): đang dùng, và không giới hạn vùng hoặc có vùng này. Chưa chọn vùng thì mọi ca đang dùng. */
export const shiftFits = (shift: Pick<WorkShiftOption, "isActive" | "zones">, zoneId: string) =>
  shift.isActive && (!zoneId || !shift.zones.length || shift.zones.some(z => z.id === zoneId));

/** "Ca sáng · 06:00 – 11:00", ca qua đêm thêm "(hôm sau)". */
export const shiftText = (shift: Pick<WorkShiftOption, "name" | "start" | "end" | "endsNextDay">) =>
  `${shift.name} · ${shift.start.slice(0, 5)} – ${shift.end.slice(0, 5)}${shift.endsNextDay ? " (hôm sau)" : ""}`;

/** Câu dưới ô ca khi đã chọn: giờ làm lấy từ ca, phút nghỉ trừ khi tính công, khung giờ quét mã vào ca của kế hoạch. */
export const shiftHint = (shift: Pick<WorkShiftOption, "name" | "breakMinutes" | "checkInFrom" | "checkInTo">) =>
  `Giờ làm lấy từ ca ${shift.name}, bạn vẫn sửa được. ${shift.breakMinutes ? `Trừ ${shift.breakMinutes} phút nghỉ giữa ca khi tính công. ` : ""}`
  + `Mã vào ca của kế hoạch chỉ quét được từ ${shift.checkInFrom.slice(0, 5)} đến ${shift.checkInTo.slice(0, 5)}.`;

/**
 * Giờ dự kiến xong rơi vào ngày hôm sau: chỉ khi ca đã chọn chạy qua đêm và giờ xong không sau giờ bắt đầu (máy chủ nhận giờ xong ngày hôm sau
 * khi có ca). Không có ca thì giờ xong phải sau giờ bắt đầu trong cùng ngày.
 */
export const endsNextDay = (start: string, end: string, shift: Pick<WorkShiftOption, "endsNextDay"> | null | undefined) =>
  !!shift?.endsNextDay && !!start && !!end && end <= start;

/** Ca của kế hoạch trên màn chi tiết: "Ca sáng (06:00 – 11:00) · nghỉ 30 phút · quét mã vào ca từ 05:45 đến 06:30". */
export function planShiftText(shift: PlanShiftRef): string {
  const start = shift.start.slice(0, 5), end = shift.end.slice(0, 5);
  return [
    `${shift.name} (${start} – ${end}${end <= start ? " hôm sau" : ""})`,
    shift.breakMinutes ? `nghỉ ${shift.breakMinutes} phút` : "",
    `quét mã vào ca từ ${shift.checkInFrom.slice(0, 5)} đến ${shift.checkInTo.slice(0, 5)}`,
  ].filter(Boolean).join(" · ");
}

/** "3/5 người" trong danh sách. */
export const peopleText = (plan: Pick<WorkDayPlan, "staffing">) => `${plan.staffing.present}/${plan.staffing.required} người`;

/** Kế hoạch đang làm trước, đã hủy cuối; trong mỗi nhóm theo giờ bắt đầu rồi mã. */
export const byPlanOrder = (a: WorkDayPlan, b: WorkDayPlan) =>
  Number(a.status === "Cancelled") - Number(b.status === "Cancelled") || (a.startsAt ?? "").localeCompare(b.startsAt ?? "") || a.code.localeCompare(b.code);

/** Màn Hôm nay với ngày, kế hoạch đang xem và kiểu xem cả tuần nằm trên đường dẫn, để quay lại từ màn khác về đúng chỗ. */
export const workPlansPath = (day: string, plan?: string | null, week = false) =>
  `/manage/work-plans?date=${day}${plan ? `&plan=${plan}` : ""}${week ? "&view=week" : ""}`;

/**
 * Số người còn thiếu khi máy chủ từ chối chốt người vì thiếu người (409 CONFIRM_SHORT), để hỏi "Còn thiếu n người, vẫn chốt?".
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

/** Mã QR điểm danh (bắt đầu ngày làm) và điểm danh hộ chỉ mở sau khi chốt người. */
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

/** Chữ trên nút ghi nhận khi kế hoạch chưa chốt người. */
export const RECORD_LOCK_TEXT = "Chốt người trước";

/** Chữ trên nút ghi nhận khi chưa đến ngày làm của kế hoạch. */
export const RECORD_NOT_YET_TEXT = "Chưa đến ngày làm";

/** Ghi nhận từ kế hoạch được ngay (`open`), phải chốt người trước (`needsLock`), hay chưa đến ngày làm (`notYet`). */
export type RecordGate = "open" | "needsLock" | "notYet";

/**
 * Máy chủ chỉ cho ghi nhận từ kế hoạch (thả giống, thu hoạch, ươm giống) vào đúng ngày làm: ngày làm sau hôm nay thì từ chối PLAN_NOT_RUNNING
 * "chưa đến ngày"; hôm nay mà kế hoạch còn Chưa đủ người hoặc Đủ người thì từ chối PLAN_NOT_LOCKED. Chỉ áp dụng khi máy chủ có chốt người
 * (có `canLock` hoặc `canUnlock`): backend cũ không gửi, ghi nhận như trước. `today` là ngày yyyy-MM-dd theo giờ Việt Nam; `workDate` có thể kèm giờ.
 */
export function recordGate(plan: Pick<WorkDayPlan, "status" | "workDate" | "allowed">, today: string): RecordGate {
  if (plan.allowed.canLock === undefined && plan.allowed.canUnlock === undefined) return "open";
  if (plan.status !== "Staffing" && plan.status !== "Ready" && plan.status !== "Locked") return "open";
  const day = plan.workDate.slice(0, 10);
  if (day > today) return "notYet";
  return day === today && plan.status !== "Locked" ? "needsLock" : "open";
}

/** Người dùng không chốt người được (`canLock` false): nhờ người phụ trách. `canLock` chưa biết (không tải được kế hoạch) thì vẫn thử chốt. */
export const canLockPlan = (plan: Pick<WorkDayPlan, "allowed"> | null | undefined) => plan?.allowed.canLock !== false;

/** "Nhờ người phụ trách Nguyễn Văn A chốt người." */
export const askResponsibleText = (plan: Pick<WorkDayPlan, "responsible"> | null | undefined) =>
  `Nhờ người phụ trách${plan?.responsible.name ? ` ${plan.responsible.name}` : ""} chốt người.`;

/** Câu giải thích dưới nút ghi nhận khi chưa ghi được (`action` như "ghi phiên thả giống"): chưa đến ngày, chưa chốt người, hoặc nhờ người phụ trách chốt. */
export function recordGateHint(plan: Pick<WorkDayPlan, "code" | "workDate" | "allowed" | "responsible">, gate: Exclude<RecordGate, "open">, action: string): string {
  if (gate === "notYet") return `Kế hoạch ${plan.code} làm ngày ${date(plan.workDate)}. Chưa đến ngày làm nên chưa ${action} được.`;
  return canLockPlan(plan)
    ? `Kế hoạch ${plan.code} chưa chốt người. Hãy chốt người trước rồi ${action}.`
    : `Kế hoạch ${plan.code} chưa chốt người. ${askResponsibleText(plan)}`;
}

/** Kế hoạch cần chốt người mà máy chủ nêu trong lỗi PLAN_NOT_LOCKED, kèm câu tiếng Việt của máy chủ. */
export type PlanLockRequest = { planId: string; planCode: string; sentence: string };

const PLAN_NOT_LOCKED_SENTENCE = "Kế hoạch chưa chốt người nên chưa ghi nhận được. Hãy chốt người trước.";
const VIETNAMESE_SENTENCE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

/** Đọc lỗi 409 PLAN_NOT_LOCKED của lúc ghi nhận; null với mọi lỗi khác hoặc khi lỗi không nêu kế hoạch. Câu của máy chủ còn gọi bước này là "chốt lịch" nên đổi sang "chốt người". */
export function planLockRequestOf(error: unknown): PlanLockRequest | null {
  if (!isApiError(error) || error.status !== 409 || error.details.reasonCode !== "PLAN_NOT_LOCKED") return null;
  const { planId, planCode, detail } = error.details;
  if (typeof planId !== "string" || !planId) return null;
  const sentence = typeof detail === "string" && VIETNAMESE_SENTENCE.test(detail) ? lockStepWording(detail) : PLAN_NOT_LOCKED_SENTENCE;
  return { planId, planCode: typeof planCode === "string" ? planCode : "", sentence };
}
