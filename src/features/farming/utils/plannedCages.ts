/** Số lồng dự kiến của kế hoạch làm tròn để gợi ý (kế hoạch có thể lẻ); null khi không có hoặc làm tròn xuống dưới 1 lồng thì không gợi ý. */
export function plannedCagesHint(expected: number | null): number | null {
  if (expected === null) return null;
  const rounded = Math.round(expected);
  return rounded >= 1 ? rounded : null;
}
