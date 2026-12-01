import type { EmployeeRequestType } from "@/features/workforce/models/EmployeeRequest";
import type { PlanAttendanceAction, PlanAttendanceCode } from "@/features/workforce/models/WorkDayPlan";

/** Nơi lấy vị trí của phiên: Zalo (đáng tin) hoặc trình duyệt của bản web; null khi HTX tắt "bắt buộc vị trí". */
export type SessionLocationSource = "Zalo" | "Browser";

/** Phiên điểm danh của một kế hoạch và một chiều (vào ca hoặc ra ca), do người phụ trách mở (`api/work-day-plans/{id}/attendance-sessions`). */
export type AttendanceSession = {
  id: string;
  planId: string;
  planCode: string;
  action: PlanAttendanceAction;
  openedAt: string;
  expiresAt: string;
  closedAt: string | null;
  /** False khi phiên đã hết giờ hoặc đã đóng; phiên hết giờ mà chưa đóng vẫn gia hạn hoặc đóng được. */
  isOpen: boolean;
  openedBy: string | null;
  locationSource: SessionLocationSource | null;
  accuracyMeters: number | null;
  radiusMeters: number;
  requireLocation: boolean;
  memberCount: number;
  scannedCount: number;
  /** Máy chủ nói gia hạn được hay không (chưa chạm mức 4 giờ). Backend cũ không gửi: app tự tính từ giờ mở. */
  canExtend?: boolean;
  /** Khoảng cách tối đa được chấp nhận, mét: bán kính cộng sai số. Backend cũ không gửi: dùng `radiusMeters`. */
  allowedMeters?: number | null;
};

/** Mở phiên: Mini App gửi hai token của Zalo; máy chủ tự đổi `locationToken` ra tọa độ. */
export type OpenAttendanceSession = {
  action: PlanAttendanceAction;
  zaloAccessToken?: string;
  locationToken?: string;
};

export type AttendanceSessionOpened = { session: AttendanceSession; code: PlanAttendanceCode };

export type ScannedPerson = {
  scanAttemptId: string;
  employeeId: string;
  code: string | null;
  name: string;
  at: string;
  distanceMeters: number | null;
};

export type RefusedScan = {
  scanAttemptId: string;
  employeeId: string;
  code: string | null;
  name: string;
  phoneNumber: string | null;
  at: string;
  reasonCode: string;
  /** Câu tiếng Việt của máy chủ. */
  reason: string;
  distanceMeters: number | null;
};

/** Phiên kèm người đã quét và lần quét bị từ chối, mới nhất trước; `code` null khi phiên không còn mở. */
export type AttendanceSessionLive = {
  session: AttendanceSession;
  code: PlanAttendanceCode | null;
  scanned: ScannedPerson[];
  refused: RefusedScan[];
};

/** Nội dung nhân viên gửi khi quét: mã QR và hai token vị trí, cộng mã máy giữ ổn định trên điện thoại. */
export type AttendanceScanBody = {
  code: string;
  /** Thiếu khi điện thoại không lấy được token: máy chủ trả LOCATION_REQUIRED kèm yêu cầu điền sẵn. */
  zaloAccessToken?: string;
  locationToken?: string;
  deviceId: string;
};

/** Yêu cầu chấm công điền sẵn từ lần quét bị từ chối, đúng dạng của `POST api/me/leave-requests`. */
export type AttendanceRequestDraft = {
  type: EmployeeRequestType;
  day: string;
  requestedTime: string;
  /** Thiếu khi lần quét chưa được máy chủ ghi lại (Zalo không trả lời): yêu cầu gửi không kèm bằng chứng. */
  scanAttemptId?: string;
  planId: string;
  /** Rỗng khi chưa biết kế hoạch. */
  planCode: string;
  reasonCode: string;
  /** Đầu câu lý do để nhân viên viết tiếp. */
  reasonPlaceholder: string;
  distanceMeters?: number | null;
};

/** Lần quét bị từ chối: lý do cho màn kết quả của nhân viên. */
export type ScanRefusal = {
  reasonCode: string | null;
  text: string;
  distanceMeters: number | null;
  scanAttemptId: string | null;
  requestDraft: AttendanceRequestDraft | null;
  /** Gợi ý mở cài đặt quyền vị trí của Zalo. */
  locationHelp: boolean;
  /** Việc nên làm tiếp, riêng cho từng trường hợp; null khi câu chính đã đủ (đã ghi giờ, quét quá nhanh, Zalo không trả lời). */
  hint: string | null;
};

/** Một việc của nhân viên trong ngày hôm nay (thẻ "Việc hôm nay" ở trang chủ). */
export type TodayJob = {
  planId: string;
  planCode: string;
  place: string;
  hours: string;
};
