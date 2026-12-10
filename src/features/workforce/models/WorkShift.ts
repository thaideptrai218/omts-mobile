/** Vùng mà một ca làm việc áp dụng. */
export type WorkShiftZone = { id: string; code: string; name: string };

/**
 * Ca làm việc của HTX (`GET api/work-shifts`, `WorkShiftView`): Chủ HTX đặt trên web, người lập kế hoạch ngày làm chọn một ca cho kế hoạch.
 * Giờ dạng "HH:mm:ss". `endsNextDay`: ca chạy qua nửa đêm. `zones` rỗng là ca của mọi vùng. `durationMinutes` tính từ giờ bắt đầu tới giờ
 * xong, gồm cả giờ nghỉ; `checkInFrom`, `checkInTo` là khung giờ quét mã vào ca của kế hoạch có ca này.
 */
export type WorkShiftOption = {
  id: string;
  name: string;
  start: string;
  end: string;
  endsNextDay: boolean;
  durationMinutes: number;
  breakMinutes: number;
  checkInFrom: string;
  checkInTo: string;
  zones: WorkShiftZone[];
  isActive: boolean;
  inUse: boolean;
  rowVersion: string;
};
