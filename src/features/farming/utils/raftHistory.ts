/** Khoảng ngày "yyyy-MM-dd"; chuỗi rỗng là không giới hạn đầu đó. */
export type Days = { from: string; to: string };

/** Ngày có nằm trong khoảng không. */
export const inDays = (day: string, days: Days) => (!days.from || day >= days.from) && (!days.to || day <= days.to);

/**
 * Khoảng ngày để hỏi lô thu hoạch: khoảng người dùng chọn, thu hẹp theo chu kỳ đã chọn. `empty` khi hai khoảng không giao nhau (không có gì để hỏi).
 */
export function harvestWindow(days: Days, cycle?: { startDate: string; closeDate: string | null }): Days & { empty: boolean } {
  const start = cycle?.startDate.slice(0, 10) ?? "";
  const close = cycle?.closeDate?.slice(0, 10) ?? "";
  const from = days.from > start ? days.from : start;
  const to = days.to && close ? (days.to < close ? days.to : close) : days.to || close;
  return { from, to, empty: !!from && !!to && from > to };
}
