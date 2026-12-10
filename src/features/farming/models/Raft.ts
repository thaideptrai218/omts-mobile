import type { FarmingWarning } from "@/features/farming/models/FarmingWarning";
import type { ZoneRef } from "@/features/farming/models/Zone";

// Bè (FARM-04). Một bè có số hàng và kích thước (chiều dài, chiều rộng tính bằng mét); app không lưu mốc hay sơ đồ từng hàng.

/** Một hàng của bè: Đang dùng hoặc Đã gỡ (hàng gỡ khỏi cuối bè giữ số và dữ liệu cũ, BR-FARM-04). */
export type LaneView = {
  id: string;
  laneNumber: number;
  statusId: number;
  status: string;
};

/** Ảnh bè, tối đa ba ảnh theo thứ tự; `url` là đường dẫn đọc có hạn, không lưu lại. */
export type RaftPhoto = {
  id: string;
  sortOrder: number;
  url: string;
};

export type RaftListItem = {
  id: string;
  zoneId: string;
  code: string | null;
  latitude: number | null;
  longitude: number | null;
  size: string | null;
  laneCount: number;
  statusId: number;
  status: string | null;
  /** Chu kỳ nuôi đang mở của bè (id và ngày bắt đầu), null khi bè chưa nuôi; máy chủ chưa trả trường này thì không có. */
  currentCycle?: RaftCurrentCycle | null;
};

export type RaftCurrentCycle = {
  id: string;
  startDate: string;
};

export type RaftView = {
  id: string;
  zone: ZoneRef;
  code: string | null;
  latitude: number | null;
  longitude: number | null;
  location: string | null;
  size: string | null;
  conditionNotes: string | null;
  photos: RaftPhoto[];
  statusId: number;
  status: string | null;
  /** Số hàng đang dùng. */
  laneCount: number;
  /** Mọi hàng theo số, kể cả hàng đã gỡ. */
  lanes: LaneView[];
  /** Tiền vật tư đã dùng trên bè, theo giá mua gần nhất của từng vật tư (BR-FARM-05). */
  materialCost: number | null;
  rowVersion: string | null;
  /** Chiều dài (dọc theo dây) và chiều rộng (ngang qua các hàng) tính bằng mét; null với bè cũ chỉ có `size` dạng chữ khác "24 m x 10 m". */
  lengthM?: number | null;
  widthM?: number | null;
  /** Diện tích mặt bè (m²), máy chủ tính từ chiều dài và chiều rộng. */
  areaM2?: number | null;
};

/** Kết quả thêm, sửa bè hoặc đổi ảnh bè (FARM-04.0 bước 6). */
export type RaftSaved = {
  raft: RaftView;
  message: string;
  messageCode: string;
  /** Lưu ý không chặn lưu, ví dụ bè xa vùng hơn 5 km hoặc nằm ngoài ranh giới vùng. */
  warnings?: FarmingWarning[] | null;
};

/**
 * Thêm hoặc sửa bè. Mã, kích thước và số hàng (1 đến 200) bắt buộc; tọa độ không bắt buộc nhưng phải có cả hai. Sửa số hàng thì
 * backend gỡ các hàng cuối hoặc dùng lại hàng đã gỡ. Kích thước gửi bằng `lengthM` và `widthM` (mét, cả hai cùng có: dài 1 đến
 * 500, rộng 1 đến 200, tối đa 2 chữ số sau dấu phẩy); khi đó máy chủ bỏ qua `size` và tự ghi "{dài} m x {rộng} m". Hai số đều null
 * là cách gửi cũ: chỉ có `size` dạng chữ, dùng khi sửa bè cũ mà chưa nhập số đo.
 */
export type SaveRaft = {
  code: string;
  latitude: number | null;
  longitude: number | null;
  location: string | null;
  size: string | null;
  lengthM: number | null;
  widthM: number | null;
  conditionNotes: string | null;
  laneCount: number;
  rowVersion?: string | null;
};
