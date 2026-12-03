import type { HarvestPlanLineDraft, SaveHarvestPlanLine } from "@/features/farming/models/HarvestPlan";

import { parseNumber } from "@/utils/format";

/** Số lồng lớn nhất của một dòng hay một lô. */
export const MAX_PLAN_CAGES = 100000;

/** Số lồng dự kiến tối đa 2 chữ số thập phân, lớn hơn 0 (0,5 là nửa lồng). */
export const cagesOk = (n: number) => n > 0 && n <= MAX_PLAN_CAGES && Math.abs(Math.round(n * 100) - n * 100) < 1e-6;

/** Lỗi của các dòng bè trên form, theo câu của bản web; rỗng khi hợp lệ. Số lồng dự kiến để trống được. */
export function harvestLinesError(lines: HarvestPlanLineDraft[], label = "Bè"): string {
  for (const [i, line] of lines.entries()) {
    const name = `${label} ${i + 1}`;
    if (!line.raftId) return `${name}: chọn bè.`;
    if (lines.findIndex((l) => l.raftId === line.raftId) !== i) return `${name}: bè đã có ở dòng khác của kế hoạch.`;
    const cages = line.cages.trim() ? parseNumber(line.cages) : null;
    if (line.cages.trim() && (cages === null || !cagesOk(cages))) return `${name}: lồng dự kiến phải lớn hơn 0 và có tối đa 2 số lẻ (được nhập 0,5).`;
    const people = parseNumber(line.people);
    if (people === null || !Number.isInteger(people) || people < 1 || people > 500) return `${name}: số người cần phải từ 1 đến 500.`;
  }
  return "";
}

/** Một dòng mới gửi lên: không kèm luống, người phụ trách để trống thì backend chọn Quản lý vùng. */
export const newHarvestLine = (l: HarvestPlanLineDraft, note: string | null = null): SaveHarvestPlanLine => ({
  raftId: l.raftId,
  laneNumbers: [],
  expectedCageCount: l.cages.trim() ? parseNumber(l.cages) : null,
  note,
  requiredPeople: parseNumber(l.people) ?? 1,
  ...(l.responsible ? { responsibleAccountId: l.responsible } : {}),
});
