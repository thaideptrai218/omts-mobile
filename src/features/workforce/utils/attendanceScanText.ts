import type { AttendanceRequestDraft, RefusedScan, ScanRefusal } from "@/features/workforce/models/AttendanceSession";
import { distanceText } from "@/features/workforce/utils/attendanceSession";
import { isApiError } from "@/services/errors";
import { errorText } from "@/utils/errorText";

/** Chữ cho lần quét bị từ chối trong danh sách của người phụ trách (máy chủ đã gửi câu tiếng Việt; thiếu thì dùng câu của app). */
const REFUSED_FALLBACK: Record<string, string> = {
  LOCATION_REQUIRED: "Không lấy được vị trí",
  TOO_FAR: "Quá xa điểm điểm danh",
  DEVICE_USED: "Điện thoại đã quét cho người khác",
  SESSION_CLOSED: "Quét sau khi phiên đã đóng",
  CODE_EXPIRED: "Mã QR đã hết hạn",
};

const VIETNAMESE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

/** Lý do của một lần quét bị từ chối để hiện cho người phụ trách. */
export function refusedReasonText(refused: Pick<RefusedScan, "reasonCode" | "reason">): string {
  if (refused.reason && VIETNAMESE.test(refused.reason)) return refused.reason;
  return REFUSED_FALLBACK[refused.reasonCode] ?? "Bị từ chối";
}

function isDraft(value: unknown): value is AttendanceRequestDraft {
  const v = value as Partial<AttendanceRequestDraft> | null;
  return !!v && typeof v === "object" && typeof v.scanAttemptId === "string" && typeof v.type === "string" && typeof v.day === "string" && typeof v.requestedTime === "string";
}

/**
 * Lần quét điểm danh thất bại → thẻ kết quả của nhân viên: câu nói rõ lý do và cách xử lý, khoảng cách khi biết, yêu cầu chấm công điền
 * sẵn khi máy chủ đã ghi lại lần quét (`requestDraft`). Lỗi khác (mất mạng, Zalo không trả lời, phiên hết hạn) dùng câu chung của app và
 * không có yêu cầu điền sẵn.
 */
export function describeScanRefusal(error: unknown): ScanRefusal {
  if (!isApiError(error)) return { reasonCode: null, text: errorText(error), distanceMeters: null, scanAttemptId: null, requestDraft: null, locationHelp: false };
  const d = error.details;
  const reasonCode = typeof d.reasonCode === "string" ? d.reasonCode : null;
  const distance = typeof d.distanceMeters === "number" ? d.distanceMeters : null;
  const draft = isDraft(d.requestDraft) ? d.requestDraft : null;
  const scanAttemptId = typeof d.scanAttemptId === "string" ? d.scanAttemptId : (draft?.scanAttemptId ?? null);
  let text = errorText(error);
  // Zalo không trả lời (503, chữ của máy chủ là tiếng Anh) và giới hạn 10 lần quét mỗi phút (429): máy chủ chưa ghi lần quét nào, không có yêu cầu điền sẵn.
  if (error.status === 503) text = "Zalo chưa trả lời nên chưa ghi giờ được. Hãy quét lại sau ít phút.";
  if (error.status === 429) text = "Bạn quét quá nhanh, thử lại sau ít phút.";
  if (reasonCode === "TOO_FAR" && distance !== null && !text.includes(String(distance))) text = `Bạn đang cách điểm điểm danh ${distanceText(distance)}. Hãy đến gần nơi người phụ trách đang đứng rồi quét lại.`;
  // 409 không kèm lý do: giờ này đã được ghi từ trước.
  if (error.status === 409 && reasonCode === null && !draft) text = "Giờ của bạn đã được ghi rồi, không cần quét lại.";
  return { reasonCode, text, distanceMeters: distance, scanAttemptId, requestDraft: draft, locationHelp: reasonCode === "LOCATION_REQUIRED" };
}

/**
 * Lỗi khi gửi yêu cầu chấm công từ lần quét: mỗi lần quét chỉ có một yêu cầu (409 kèm `existingId`; yêu cầu đã hủy thì được gửi lại), giờ cần ghi phải trong
 * vòng 30 phút quanh lần quét (400 "Scan attempt"), tài khoản chưa gắn hồ sơ nhân viên (403). Lỗi khác dùng câu chung.
 */
export function requestErrorText(error: unknown): string {
  if (isApiError(error)) {
    if (error.status === 409 && typeof error.details.existingId === "string") return "Bạn đã gửi yêu cầu cho lần quét này. Chờ người phụ trách hoặc Chủ HTX duyệt.";
    if (error.status === 403) return "Tài khoản này chưa gắn hồ sơ nhân viên nên chưa gửi được yêu cầu. Hãy báo HTX.";
    if (error.status === 429) return "Bạn thao tác quá nhanh, thử lại sau ít phút.";
  }
  return errorText(error);
}

/** Máy chủ đòi lý do khi ghi tay cho người từng bị từ chối khi quét (400, field "Reason"). */
export const needsManualReason = (error: unknown) => isApiError(error) && error.status === 400 && error.details.field === "Reason";

/** Câu của thẻ thành công: "Đã vào ca lúc 06:15 · KNL000123 · cách điểm điểm danh 35 m". Giờ do màn truyền vào đã định dạng. */
export function scanSuccessLine(planCode: string, clockText: string, checkIn: boolean, distanceMeters: number | null | undefined): string {
  const near = distanceMeters === null || distanceMeters === undefined ? "" : `, cách điểm điểm danh ${distanceText(distanceMeters)}`;
  return `${checkIn ? "Vào ca" : "Ra ca"} lúc ${clockText} ở kế hoạch ${planCode}${near}.`;
}

/** Nhân viên đã viết thêm sau đầu câu gợi ý của máy chủ (không chỉ để nguyên hoặc xóa trống). */
export const reasonFinished = (draft: Pick<AttendanceRequestDraft, "reasonPlaceholder">, reason: string) => reason.trim().length > draft.reasonPlaceholder.trim().length;
