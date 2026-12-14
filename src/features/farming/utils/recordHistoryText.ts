import type { RecordHistoryChange } from "@/features/farming/models/RecordHistory";
import { date, dateTime } from "@/utils/format";

/** Giá trị mã mà máy chủ cũ còn gửi bằng tiếng Anh. */
const CODES: Record<string, string> = {
  OPEN: "Đang mở", CLOSED: "Đã kết thúc", AWAITING_WEIGHING: "Chờ cân", REOPENED: "Đã mở lại",
  NotPublished: "Chưa công khai", Published: "Đã công khai", Withdrawn: "Đã rút công khai",
  SoldWholeLot: "Bán hết lô", Unsold: "Không bán hết", Spoiled: "Hư hỏng", TimeLimitReached: "Quá thời hạn bán",
  true: "Có", false: "Không", True: "Có", False: "Không",
};
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Không có gì để đọc: trống, hoặc là mã nội bộ (người dùng không bao giờ thấy GUID). */
const isBlank = (value: string | null | undefined) => !value || !value.trim() || GUID.test(value.trim());

function valueText(value: string | null, unit: string | null): string {
  if (isBlank(value)) return "—";
  const text = value!.trim();
  if (CODES[text]) return CODES[text];
  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) return dateTime(text);
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return date(text);
  return unit && /^-?[\d.,]+$/.test(text) ? `${text} ${unit}` : text;
}

/** "Số lồng: 4 → 5"; lần tạo mới (mọi giá trị cũ đều trống) thì "Số lồng: 5". Trường trống cả hai đầu thì bỏ. */
export function historyChangeTexts(changes: readonly RecordHistoryChange[]): string[] {
  const shown = changes.filter((c) => !(isBlank(c.from) && isBlank(c.to)));
  const created = shown.every((c) => isBlank(c.from));
  return shown.map((c) => {
    const label = c.label?.trim() || "Thông tin khác";
    return created ? `${label}: ${valueText(c.to, c.unit)}` : `${label}: ${valueText(c.from, c.unit)} → ${valueText(c.to, c.unit)}`;
  });
}

/** Tên việc bằng tiếng Việt của máy chủ; máy chủ cũ gửi mã tiếng Anh thì chỉ ghi "Thay đổi". */
export const historyActionText = (label: string | null) => (label && !/^[A-Za-z0-9_.-]+$/.test(label.trim()) ? label.trim() : "Thay đổi");
