import type { PublicLanding } from "@/features/account/models/CooperativeInfo";
import { api } from "@/services/httpClient";

/**
 * Hồ sơ HTX công khai, cùng nguồn với trang giới thiệu của bản web: Chủ HTX sửa ở "Hồ sơ HTX" trên web thì app thấy ngay.
 * Không gửi token, vì người chưa liên kết tài khoản cũng phải xem được thông tin HTX. Máy chủ không công bố mã số thuế ở đây.
 */
export const publicCooperative = () => api<PublicLanding>("/api/public/landing", { auth: false }).then((landing) => landing.cooperative);
