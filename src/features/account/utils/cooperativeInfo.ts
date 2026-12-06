import type { CooperativeInfo } from "@/features/account/models/CooperativeInfo";
import type { ProvenanceCooperative } from "@/features/traceability/models/PublicOrigin";

import { COOPERATIVE } from "@/constants/cooperative";

const filled = (value: string | null | undefined) => value?.trim() || null;

/**
 * Thông tin HTX để hiện: hồ sơ trên máy chủ trước; chưa tải được (mất mạng) hoặc ô còn trống thì dùng giá trị dự phòng trong
 * `COOPERATIVE`, để mục bắt buộc của Zalo không bao giờ trống.
 */
export function cooperativeInfo(server: ProvenanceCooperative | null): CooperativeInfo {
  return {
    name: filled(server?.fullName) ?? COOPERATIVE.name,
    address: filled(server?.officeAddress) ?? COOPERATIVE.address,
    phone: filled(server?.phoneNumber) ?? COOPERATIVE.phone,
    email: filled(server?.email) ?? COOPERATIVE.email,
  };
}
