import type { AttendanceScanBody, ScanRefusal } from "@/features/workforce/models/AttendanceSession";
import type { AttendanceScanned } from "@/features/workforce/models/WorkDayPlan";
import { describeScanRefusal } from "@/features/workforce/utils/attendanceScanText";

/** Những thứ một lần quét cần từ bên ngoài (Zalo, máy chủ, bộ nhớ); màn truyền bản thật, kiểm thử truyền bản giả. */
export type ScanFlowDeps = {
  guard: { has: (id: string) => boolean; add: (id: string) => void };
  accessToken: () => Promise<string | null>;
  locationToken: () => Promise<string | null>;
  insideZalo: () => boolean;
  deviceId: () => string;
  post: (body: AttendanceScanBody) => Promise<AttendanceScanned>;
  now?: () => Date;
};

export type ScanOutcome = { kind: "already" } | { kind: "done"; result: AttendanceScanned } | { kind: "refused"; refusal: ScanRefusal };

export const NOT_IN_ZALO_TEXT = "Chỉ chấm công được khi mở OMTS trong Zalo.";

/**
 * Một lần quét điểm danh, từ mã QR đến kết quả. `scanId` là định danh của lần quét (mỗi lần người dùng quét là một id mới, kể cả quét lại đúng mã cũ): id đã gửi rồi
 * thì không gửi lại (`already`), để quay lại màn kết quả cũ bằng nút Back không đem một mã đã hết hạn đi gửi và bị ghi một lần từ chối sai.
 * Không lấy được access token trong Zalo (từ chối quyền, Zalo lỗi tạm) thì vẫn gửi không kèm token: máy chủ ghi lần quét và trả LOCATION_REQUIRED cùng yêu cầu điền sẵn. Chỉ khi
 * thật sự ngoài Zalo mới dừng, không gửi gì. Mọi lỗi đổi thành `refused` có chữ cho nhân viên.
 */
export async function runAttendanceScan(scanId: string, code: string, deps: ScanFlowDeps): Promise<ScanOutcome> {
  if (deps.guard.has(scanId)) return { kind: "already" };
  try {
    const [access, location] = await Promise.all([deps.accessToken(), deps.locationToken()]);
    if (!access && !deps.insideZalo()) {
      return { kind: "refused", refusal: { reasonCode: null, text: NOT_IN_ZALO_TEXT, distanceMeters: null, scanAttemptId: null, requestDraft: null, locationHelp: false, hint: null } };
    }
    deps.guard.add(scanId);
    const result = await deps.post({ code, zaloAccessToken: access ?? undefined, locationToken: location ?? undefined, deviceId: deps.deviceId() });
    return { kind: "done", result };
  } catch (e) {
    return { kind: "refused", refusal: describeScanRefusal(e, code, deps.now?.()) };
  }
}
