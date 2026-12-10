import type { AttendanceTier } from "@/features/workforce/models/Attendance";

/** Một ngày có 1440 phút; bảng quy đổi của máy chủ không vượt quá mốc này. */
const DAY = 24 * 60;

/** Độ dài một ca HTX đang dùng (chủ dự án chốt 09/12/2026): 3 giờ. */
export const DEFAULT_SHIFT_MINUTES = 180;

/**
 * Số công của số phút làm trong ngày theo bảng quy đổi: mức chứa số phút đó (tính từ "từ", dưới "đến dưới"),
 * 0 khi chưa tới mức đầu tiên. Máy chủ tính đúng như vậy (`AttendanceTierRules.ShiftsOf`).
 */
export function shiftsFor(tiers: readonly AttendanceTier[], minutes: number): number {
  if (minutes <= 0) return 0;
  const tier = tiers.filter(t => t.fromMinutes <= minutes).sort((a, b) => b.fromMinutes - a.fromMinutes)[0];
  return tier && (tier.toMinutes === null || minutes < tier.toMinutes) ? tier.shifts : 0;
}

/**
 * Bảng "tròn theo ca" (chủ dự án chốt 09/12/2026): công tính theo từng ngày, mỗi ca dài `shiftMinutes` phút, phần lẻ từ nửa ca
 * trở lên tính thêm một ca, dưới nửa ca thì bỏ. Với ca 3 giờ: dưới 1 giờ 30 phút là 0 công, từ 1 giờ 30 phút là 1 công,
 * từ 4 giờ 30 phút là 2 công, 7 giờ 30 phút (2,5 ca) là 3 công. Các mức nối liền nhau tới hết ngày, mức cuối để mở.
 */
export function roundedShiftTiers(shiftMinutes = DEFAULT_SHIFT_MINUTES): AttendanceTier[] {
  const half = Math.ceil(shiftMinutes / 2);
  const starts: number[] = [];
  for (let from = half; from <= DAY; from += shiftMinutes) starts.push(from);
  return starts.map((from, i) => ({ fromMinutes: from, toMinutes: starts[i + 1] ?? null, shifts: i + 1 }));
}

/** Hai bảng giống hệt nhau từng mức. */
export function sameTiers(a: readonly AttendanceTier[], b: readonly AttendanceTier[]) {
  return a.length === b.length && a.every((t, i) => t.fromMinutes === b[i].fromMinutes && t.toMinutes === b[i].toMinutes && t.shifts === b[i].shifts);
}

/** "45 phút", "3 giờ", "4 giờ 30 phút". */
export function durationText(minutes: number) {
  if (minutes < 60) return `${minutes} phút`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} giờ ${rest} phút` : `${minutes / 60} giờ`;
}

/** "1,5 công". */
export const congText = (shifts: number) => `${shifts.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} công`;

/**
 * Tên ngắn của bảng để hiện trong lịch sử: "Tròn theo ca 3 giờ" khi đúng bảng tròn theo ca, "Bảng mặc định (làm tròn xuống
 * nửa công)" khi đúng bảng lúc dựng hệ thống, còn lại "Bảng riêng, n mức".
 */
export function tiersName(tiers: readonly AttendanceTier[]) {
  for (const hours of [2, 3, 4, 6, 8]) {
    if (sameTiers(tiers, roundedShiftTiers(hours * 60))) return `Tròn theo ca ${hours} giờ`;
  }
  if (sameTiers(tiers, defaultTiers())) return "Bảng mặc định (làm tròn xuống nửa công)";
  return `Bảng riêng, ${tiers.length} mức`;
}

/**
 * Bảng lúc dựng hệ thống (`AttendanceTierRules.Default`): ca 3 giờ, dung sai 15 phút, làm tròn xuống nửa công, kê tới 12 giờ.
 * Chỉ dùng để gọi tên bảng; máy chủ mới là nơi giữ bảng thật.
 */
function defaultTiers(): AttendanceTier[] {
  const shift = 180, tolerance = 15, upTo = 12 * 60;
  const starts: number[] = [];
  for (let k = 1; ; k++) {
    const from = Math.max(0, Math.floor((k * shift + 1) / 2) - tolerance);
    if (k > 1 && from > upTo) break;
    starts.push(from);
  }
  return starts.map((from, i) => ({ fromMinutes: from, toMinutes: starts[i + 1] ?? null, shifts: (i + 1) * 0.5 }));
}
