/**
 * Thông tin bắt buộc phải hiển thị trong Mini App theo điều khoản của Zalo (CLAUDE.md mục 4).
 * Tên, địa chỉ, điện thoại, email lấy từ hồ sơ HTX trên máy chủ (`api/public/landing`, Chủ HTX sửa ở "Hồ sơ HTX" trên web);
 * địa chỉ và điện thoại dưới đây chỉ dùng khi chưa tải được hồ sơ, lấy giống chân trang của bản web (`landing-contact.ts`).
 */
export const COOPERATIVE = {
  /** Tên Mini App, phải trùng với `title` trong app-config.json và tên khai báo ở Mini App Center. */
  appName: "Truy xuất nguồn gốc hàu và quản lý hàu Trung Nam",
  name: "Hợp tác xã Thủy sản Trung Nam",
  shortName: "HTX Thủy sản Trung Nam",
  /**
   * Mã số HTX. Zalo bắt buộc hiện, nhưng máy chủ không công bố mã số thuế ở API công khai, nên app giữ ở đây.
   * Đang chờ HTX cho số thật: còn null thì dòng này không hiện, và chưa được gửi Zalo duyệt.
   */
  taxCode: null as string | null,
  address: "Cái Rồng 4, đặc khu Vân Đồn, Thành phố Quảng Ninh",
  phone: "0333612888",
  /** Zalo OA của HTX: kênh hỗ trợ và tiếp nhận khiếu nại, mở bằng `openChat` ngay trong Zalo. */
  zaloOaId: "1516989846787639736",
  service: "Quản lý nuôi trồng và truy xuất nguồn gốc hàu của HTX Thủy sản Trung Nam.",
  appVersion: "1.0.0",
};
