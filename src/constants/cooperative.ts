/**
 * Thông tin bắt buộc phải hiển thị trong Mini App theo điều khoản của Zalo (CLAUDE.md mục 4).
 * Tên, địa chỉ, điện thoại, email lấy từ hồ sơ HTX trên máy chủ (`api/public/landing`, Chủ HTX sửa ở "Hồ sơ HTX");
 * địa chỉ, điện thoại, email dưới đây chỉ dùng khi chưa tải được hồ sơ hoặc ô đó còn trống. Số điện thoại và email do chủ dự án
 * xác nhận ngày 07/12/2026.
 */
export const COOPERATIVE = {
  /** Tên Mini App, phải trùng với `title` trong app-config.json và tên khai báo ở Mini App Center. */
  appName: "Truy xuất nguồn gốc hàu và quản lý hàu Trung Nam",
  name: "Hợp tác xã Thủy sản Trung Nam",
  shortName: "HTX Thủy sản Trung Nam",
  /** Mã số thuế của HTX (chủ dự án cho ngày 07/12/2026). Zalo bắt buộc hiện, nhưng API công khai không trả số này, nên app giữ ở đây. */
  taxCode: "5702032964",
  address: "Cái Rồng 4, đặc khu Vân Đồn, Thành phố Quảng Ninh",
  phone: "0333612888",
  email: "htxthuysantrungnam68@gmail.com",
  /** Zalo OA của HTX: kênh hỗ trợ và tiếp nhận khiếu nại, mở bằng `openChat` ngay trong Zalo. */
  zaloOaId: "1516989846787639736",
  service: "Quản lý nuôi trồng và truy xuất nguồn gốc hàu của HTX Thủy sản Trung Nam.",
  appVersion: "1.0.0",
};
