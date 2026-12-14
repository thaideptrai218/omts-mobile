import type { HarvestPlan, HarvestPlanLine, HarvestPlanLineDraft, UpdateHarvestPlan } from "@/features/farming/models/HarvestPlan";

import { newHarvestLine } from "@/features/farming/utils/harvestLines";
import { num } from "@/utils/format";

/*
 * Sửa kế hoạch thu hoạch đang mở (`PUT` thay toàn bộ). Bè đã ghi lô hoặc đã bỏ luống thì khóa: gửi lại đúng như máy chủ trả, kẻo bị từ chối (MSG-PLAN-03).
 */

/** Ghi chú của kế hoạch và của bè, theo giới hạn của máy chủ. */
export const PLAN_NOTE_LIMIT = { plan: 1000, line: 500 } as const;

/** Dòng bè đang có, đưa vào form. */
export const planLineDraft = (line: HarvestPlanLine): HarvestPlanLineDraft => ({
  key: line.id, id: line.id, raftId: line.raftId,
  cages: line.expectedCageCount === null ? "" : num(line.expectedCageCount),
  typed: true,
  people: String(line.workPlan?.requiredPeople ?? 1),
  responsible: line.workPlan?.responsible?.id ?? "",
  note: line.note ?? "",
});

/** Dòng bè chép sang kế hoạch mới: giữ bè, số lồng, số người; người phụ trách chọn lại. */
export const copiedLineDraft = (line: HarvestPlanLine): HarvestPlanLineDraft => ({ ...planLineDraft(line), id: undefined, responsible: "" });

/** Dòng của kế hoạch đã khóa, null khi dòng sửa được hoặc là dòng mới. */
export const lockedLine = (plan: HarvestPlan, draft: HarvestPlanLineDraft): HarvestPlanLine | null => plan.lines.find((l) => l.id === draft.id && l.locked) ?? null;

/** Thân `PUT` của form sửa; `plannedAt` gửi lại đúng chuỗi của máy chủ khi không dời lịch. */
export function editPlanBody(plan: HarvestPlan, plannedAt: string, note: string, orderIds: string[], drafts: HarvestPlanLineDraft[]): UpdateHarvestPlan {
  return {
    code: plan.code,
    plannedAt: new Date(plannedAt).getTime() === new Date(plan.plannedAt).getTime() ? plan.plannedAt : plannedAt,
    note: note.trim() || null,
    salesOrderIds: [...new Set(orderIds)],
    lines: drafts.map((draft) => {
      const locked = lockedLine(plan, draft);
      if (locked) return { id: locked.id, raftId: locked.raftId, laneNumbers: [], expectedCageCount: locked.expectedCageCount, note: locked.note, requiredPeople: null, responsibleAccountId: null };
      return { ...newHarvestLine(draft, draft.note?.trim() || null), ...(draft.id ? { id: draft.id } : {}) };
    }),
    rowVersion: plan.rowVersion,
  };
}
