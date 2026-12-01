/**
 * Nút quét QR ở giữa thanh điều hướng dùng chung cho mọi việc cần quét: đọc nội dung mã rồi mở đúng màn. Hiện
 * có mã truy xuất của hóa đơn bán và mã điểm danh của kế hoạch ngày làm; các loại mã khác thêm một quy tắc ở đây.
 */

/** Mã truy xuất do máy chủ cấp cho hóa đơn: 16 byte ngẫu nhiên dạng base64url (22 ký tự). */
const ORIGIN_TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

/**
 * Mã truy xuất trong nội dung QR hoặc chữ người dùng dán vào: đường link `.../origin/<mã>`, deeplink `?origin=<mã>`,
 * hoặc chính mã. Null khi không phải mã truy xuất của OMTS.
 */
export function originTokenFrom(text: string): string | null {
  const value = text.trim();
  const fromLink = /\/origin\/([A-Za-z0-9_-]+)/.exec(value) ?? /[?&]origin=([A-Za-z0-9_-]+)/.exec(value);
  const token = fromLink ? fromLink[1] : value;
  return ORIGIN_TOKEN.test(token) ? token : null;
}

/**
 * Mã QR điểm danh vào ca hoặc ra ca của phiên điểm danh do người phụ trách kế hoạch ngày làm mở: `OMTS-PLAN.{kế hoạch}.{phiên}.{IN|OUT}.{hạn}.{chữ ký}`.
 * Máy chủ kiểm tra chữ ký, phiên và hạn; app chỉ nhận ra dạng mã. Mã cũ chưa có phần phiên vẫn được nhận ra để máy chủ báo mã không dùng được.
 */
const PLAN_ATTENDANCE_CODE = /^OMTS-PLAN\.[0-9a-f]{32}(\.[0-9a-f]{32})?\.(IN|OUT)\.\d+\.[0-9A-F]{64}$/;

/** Màn kết quả điểm danh. */
export const ATTENDANCE_SCAN_PATH = "/account/attendance-scan";

/**
 * Gắn mã định danh của lần quét vào đường dẫn điểm danh. Mỗi lần người dùng quét là một lần mới kể cả khi quét lại đúng mã cũ; màn kết quả dùng mã này
 * (không dùng nội dung mã QR) để biết lần quét đã gửi hay chưa. Đường dẫn khác giữ nguyên.
 */
export const withScanId = (route: string, scanId: string) => (route.startsWith(`${ATTENDANCE_SCAN_PATH}?`) ? `${route}&scan=${encodeURIComponent(scanId)}` : route);

/** Đường dẫn trong app cho nội dung vừa quét, hoặc null khi mã không thuộc OMTS. */
export function routeForScan(content: string): string | null {
  const value = content.trim();
  if (PLAN_ATTENDANCE_CODE.test(value)) return `${ATTENDANCE_SCAN_PATH}?code=${encodeURIComponent(value)}`;
  const token = originTokenFrom(content);
  if (token) return `/trace?origin=${encodeURIComponent(token)}`;
  return null;
}
