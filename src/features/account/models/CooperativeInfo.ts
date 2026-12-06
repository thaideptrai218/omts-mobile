import type { ProvenanceCooperative } from "@/features/traceability/models/PublicOrigin";

/** `GET api/public/landing` (không đăng nhập): mục "Thông tin HTX" chỉ đọc khối hợp tác xã, bỏ qua ảnh và sản phẩm. */
export type PublicLanding = {
  cooperative: ProvenanceCooperative;
};

/** Thông tin HTX mà Zalo bắt buộc hiện trong app: lấy từ hồ sơ HTX trên máy chủ, ô nào trống thì dùng giá trị dự phòng của app. */
export type CooperativeInfo = {
  name: string;
  address: string;
  phone: string;
  email: string | null;
};
