import type { HarvestPlan, HarvestPlanLine, HarvestPlanLineDraft, HarvestPlanListItem, HarvestPlanOrder, UpdateHarvestPlan } from "@/features/farming/models/HarvestPlan";

import { cagesOk, harvestLinesError, MAX_PLAN_CAGES, newHarvestLine } from "@/features/farming/utils/harvestLines";
import { num, parseNumber } from "@/utils/format";

/*
 * Gắn thêm đơn vào kế hoạch thu hoạch đang mở (chốt 03/12/2026): thêm đơn và tăng số lồng dự kiến của bè chưa ghi lô, hoặc thêm bè mới.
 * `PUT` thay toàn bộ kế hoạch nên mọi dòng được gửi lại đủ, dòng đã khóa và giờ thu gửi lại đúng như server trả.
 */

const MAX_LINE_NOTE = 500;

/** Số đơn nhiều nhất của một kế hoạch (backend). */
export const MAX_PLAN_ORDERS = 20;

/** Chuyến có sẵn để chọn: chưa phục vụ đơn nào trong các đơn này; chuyến gần giờ nhận hàng của đơn nhất nằm trên. */
export function tripChoices(plans: HarvestPlanListItem[], orderIds: string[], pickupAt: string | null): HarvestPlanListItem[] {
  const free = plans.filter((p) => !p.orders.some((o) => orderIds.includes(o.id)));
  const distance = (p: HarvestPlanListItem) => Math.abs(new Date(p.plannedAt).getTime() - new Date(pickupAt ?? p.plannedAt).getTime());
  return free.sort((a, b) => distance(a) - distance(b));
}

/** Lịch ngày làm của bè đã xong hoặc đã hủy: không còn ai đi thu bè đó nữa nên không tăng lồng được (như backend #204). */
const CREW_OVER = ["Completed", "Cancelled"];

/** Bè còn nhận thêm lồng: chưa ghi lô, chưa bỏ luống, lịch của bè chưa kết thúc. */
export const lineTakesCages = (line: HarvestPlanLine): boolean =>
  !line.locked && line.state === "Open" && !(line.workPlan && CREW_OVER.includes(line.workPlan.status));

/** Bè của chuyến còn tăng được số lồng và nuôi sản phẩm các đơn cần (không biết sản phẩm thì bè nào cũng được). */
export const tripOpenLines = (plan: HarvestPlan, productIds: string[]): HarvestPlanLine[] =>
  plan.lines.filter((l) => lineTakesCages(l) && (productIds.length === 0 || (l.expectedProduct !== null && productIds.includes(l.expectedProduct.id))));

/** Số lồng dự kiến mới của bè: cộng phần thu thêm, hoặc là chính số nhập khi bè chưa ghi số lồng dự kiến. Ô trống thì giữ nguyên. */
export function plannedWith(line: HarvestPlanLine, text: string | undefined): number | null {
  const typed = text?.trim() ? parseNumber(text) : null;
  if (typed === null) return line.expectedCageCount;
  return line.expectedCageCount === null ? typed : Math.round((line.expectedCageCount + typed) * 100) / 100;
}

/** Ghi đơn gắn thêm và số lồng thêm vào ghi chú của bè, vì kế hoạch chưa lưu số lồng của từng đơn. Quá dài thì giữ ghi chú cũ. */
export function tripNote(note: string | null, cages: string, orderCodes: string): string | null {
  const n = cages.trim() ? parseNumber(cages) : null;
  const added = n === null ? `Gắn thêm đơn ${orderCodes}` : `Gắn thêm đơn ${orderCodes}: thêm ${num(n, "lồng")}`;
  const next = note ? `${note}. ${added}` : added;
  return next.length <= MAX_LINE_NOTE ? next : note;
}

/** Ghi chú mới của một bè đang có; bè chưa ghi số lồng dự kiến thì số nhập là tổng nên không ghi thành phần thu thêm. */
const noteOf = (line: HarvestPlanLine, text: string, orderCodes: string) => tripNote(line.note, line.expectedCageCount === null ? "" : text, orderCodes);

/** Lỗi của form gắn thêm đơn; rỗng khi gửi được. Không thêm lồng nào vẫn gắn được đơn: kế hoạch có thể đang dư lồng. */
export function tripError(plan: HarvestPlan, orderIds: string[], open: HarvestPlanLine[], adds: Record<string, string>, added: HarvestPlanLineDraft[]): string {
  if (orderIds.length === 0) return "Chọn ít nhất một đơn để gắn vào kế hoạch.";
  if (plan.orders.length + orderIds.length > MAX_PLAN_ORDERS) return `Một kế hoạch tối đa ${MAX_PLAN_ORDERS} đơn.`;
  for (const line of open) {
    const text = adds[line.id]?.trim();
    if (!text) continue;
    const n = parseNumber(text);
    const total = plannedWith(line, text);
    if (n === null || !cagesOk(n)) return `Bè ${line.raftCode}: số lồng phải lớn hơn 0 và có tối đa 2 số lẻ (được nhập 0,5).`;
    if (total === null || total > MAX_PLAN_CAGES) return `Bè ${line.raftCode}: tổng số lồng dự kiến quá lớn.`;
  }
  return harvestLinesError(added, "Bè thêm");
}

/** Những gì chuyến sẽ đổi, để hỏi lại trước khi lưu: "Bè B01: 10 lên 15 lồng". */
export function tripChanges(open: HarvestPlanLine[], adds: Record<string, string>, added: HarvestPlanLineDraft[], raftCode: (raftId: string) => string): string[] {
  const raised = open.filter((l) => adds[l.id]?.trim()).map((l) => {
    const total = num(plannedWith(l, adds[l.id]), "lồng");
    return l.expectedCageCount === null ? `Bè ${l.raftCode}: dự kiến ${total}` : `Bè ${l.raftCode}: ${num(l.expectedCageCount)} lên ${total}`;
  });
  return [...raised, ...added.map((l) => `Thêm bè ${raftCode(l.raftId)}${l.cages.trim() ? `: ${num(parseNumber(l.cages), "lồng")}` : ""}`)];
}

/**
 * Thân `PUT api/harvest-plans/{id}` gắn thêm đơn: giờ thu là đúng chuỗi server trả (lệch giờ bị coi là dời lịch), đơn cũ cộng đơn mới, mọi dòng kèm id; luống rỗng và
 * người để null là giữ nguyên. Dòng không tăng lồng (kể cả dòng đã khóa) y nguyên.
 */
export function addToTripBody(plan: HarvestPlan, orders: HarvestPlanOrder[], open: HarvestPlanLine[], adds: Record<string, string>, added: HarvestPlanLineDraft[]): UpdateHarvestPlan {
  const raised = new Set(open.filter((l) => adds[l.id]?.trim()).map((l) => l.id));
  const codes = orders.map((o) => o.code).join(", ");
  return {
    code: plan.code,
    plannedAt: plan.plannedAt,
    note: plan.note,
    salesOrderIds: [...new Set([...plan.orders, ...orders].map((o) => o.id))],
    lines: [
      ...[...plan.lines].sort((a, b) => a.lineNumber - b.lineNumber).map((l) => ({
        id: l.id,
        raftId: l.raftId,
        laneNumbers: [],
        expectedCageCount: raised.has(l.id) ? plannedWith(l, adds[l.id]) : l.expectedCageCount,
        note: raised.has(l.id) ? noteOf(l, adds[l.id], codes) : l.note,
        requiredPeople: null,
        responsibleAccountId: null,
      })),
      ...added.map((l) => newHarvestLine(l, tripNote(null, l.cages, codes))),
    ],
    rowVersion: plan.rowVersion,
  };
}

/** Bè của kế hoạch đã chốt mà lịch của bè chưa chốt (bè vừa thêm vào chuyến): chưa ghi thu được trong ngày, phải mời đủ người rồi chốt lịch. */
export const lineNeedsLock = (line: HarvestPlanLine): boolean =>
  line.state === "Open" && (line.workPlan?.status === "Staffing" || line.workPlan?.status === "Ready");
