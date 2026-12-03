import type { CageRow, HarvestPlan, HarvestPlanOrderDraft, PlanProvided, ProductNeed } from "@/features/farming/models/HarvestPlan";
import type { Label } from "@/models/UI";

import { lineTakesCages } from "@/features/farming/utils/harvestTrip";
import { num, parseNumber } from "@/utils/format";

/*
 * Số lồng cần thu của một kế hoạch là tổng số lồng của các đơn gắn với kế hoạch (chốt 03/12/2026). Backend quy từng đơn ra lồng (`order-draft`); phần cộng nằm ở đây.
 */

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Cần của mọi đơn cộng lại, theo sản phẩm. Một đơn không quy ra lồng được thì sản phẩm đó không biết tổng lồng, chỉ còn số lượng đặt. */
export function mergeNeeds(drafts: HarvestPlanOrderDraft[]): ProductNeed[] {
  const needs = new Map<string, ProductNeed>();
  for (const product of drafts.flatMap((d) => d.products)) {
    const quantity = num(product.quantity, product.unitName);
    const current = needs.get(product.productId);
    needs.set(product.productId, current
      ? {
          ...current,
          cages: current.cages === null || product.expectedCageCount === null ? null : round2(current.cages + product.expectedCageCount),
          quantity: `${current.quantity} + ${quantity}`,
        }
      : { productId: product.productId, productName: product.productName, cages: product.expectedCageCount, quantity });
  }
  return [...needs.values()];
}

/** "Hàu sữa 15 lồng", hoặc số lượng đặt khi không quy ra lồng được. */
export const needText = (need: ProductNeed) => `${need.productName} ${need.cages !== null ? num(need.cages, "lồng") : need.quantity}`;

/** Phần kế hoạch lo được cho một sản phẩm: bè đã ghi lô tính theo số lồng thật của lô, bè chưa thu tính theo số dự kiến, bè không thu thì không tính. */
export function planProvided(plan: HarvestPlan, productId: string): PlanProvided {
  const lines = plan.lines.filter((l) => l.expectedProduct?.id === productId);
  const open = lines.filter((l) => l.state === "Open");
  const harvested = round2(lines.reduce((sum, l) => sum + (l.lot?.cageCount ?? 0), 0));
  return {
    harvested,
    total: round2(harvested + open.reduce((sum, l) => sum + (l.expectedCageCount ?? 0), 0)),
    unknown: open.some((l) => l.expectedCageCount === null),
  };
}

/**
 * Số lồng còn thiếu của từng sản phẩm so với kế hoạch; âm là kế hoạch đang dư. `total` là tổng cần của mọi đơn, null khi không tính được tổng (có đơn đã xong): lúc đó phần thiếu là
 * đúng số lồng của các đơn mới (`added`). Sản phẩm không quy ra lồng, hoặc có bè chưa ghi số dự kiến, thì không biết thiếu bao nhiêu nên không có trong kết quả.
 */
export function shortages(plan: HarvestPlan, total: ProductNeed[] | null, added: ProductNeed[]): Map<string, number> {
  const short = new Map<string, number>();
  for (const need of total ?? added) {
    const provided = planProvided(plan, need.productId);
    if (need.cages === null || provided.unknown) continue;
    short.set(need.productId, total ? round2(need.cages - provided.total) : need.cages);
  }
  return short;
}

/**
 * Số lồng hiện ở từng ô: ô đã gõ giữ nguyên, ô chưa gõ được gợi ý phần còn thiếu của sản phẩm (làm tròn lên lồng nguyên), dồn vào bè đầu tiên chưa gõ.
 * Gõ ít đi ở một bè thì phần thiếu tự dồn sang bè chưa gõ kế tiếp.
 */
export function suggestedCages(rows: CageRow[], short: Map<string, number>): Record<string, string> {
  const left = new Map(short);
  const cages: Record<string, string> = {};
  for (const row of rows) {
    if (row.typed === null) continue;
    cages[row.key] = row.typed;
    if (row.productId !== null && left.has(row.productId)) left.set(row.productId, left.get(row.productId)! - (parseNumber(row.typed) ?? 0));
  }
  for (const row of rows) {
    if (row.typed !== null) continue;
    const missing = row.suggest && row.productId !== null ? Math.ceil(round2(left.get(row.productId) ?? 0)) : 0;
    cages[row.key] = missing > 0 ? String(missing) : "";
    if (missing > 0) left.set(row.productId!, 0);
  }
  return cages;
}

/** "thiếu 3 lồng", "dư 2 lồng" hoặc "đủ". */
export function gapText(short: number): string {
  const gap = round2(short);
  return gap > 0 ? `thiếu ${num(gap, "lồng")}` : gap < 0 ? `dư ${num(-gap, "lồng")}` : "đủ";
}

/** Nhãn của phần thiếu hay dư: thiếu thì cần chú ý. */
export function gapLabel(short: number): Label {
  const text = gapText(short);
  return { text: text.charAt(0).toUpperCase() + text.slice(1), tone: round2(short) > 0 ? "warning" : "success" };
}

/**
 * Vì sao không gắn được đơn vào kế hoạch, để Chủ HTX lập kế hoạch mới; rỗng khi gắn được. `raftProducts`: sản phẩm của các bè còn thêm được vào chuyến. Kế hoạch đã đủ lồng thì gắn được
 * dù không còn bè nào để tăng; một đơn nhiều sản phẩm mà còn sản phẩm thu thêm được thì vẫn gắn được.
 */
export function attachRefusal(plan: HarvestPlan, added: ProductNeed[], short: Map<string, number>, raftProducts: (string | null)[]): string {
  if (plan.statusId === 4205) return `Kế hoạch ${plan.code} đã hủy.`;
  if (plan.statusId === 4204) return `Kế hoạch ${plan.code} đã thu xong.`;
  if (!plan.allowedActions.includes("Edit")) return `Kế hoạch ${plan.code} không sửa được nữa.`;
  if (added.length === 0) return "";
  const blocked = added.filter((need) => {
    if ((short.get(need.productId) ?? 1) <= 0) return false;
    return !plan.lines.some((l) => lineTakesCages(l) && l.expectedProduct?.id === need.productId) && !raftProducts.includes(need.productId);
  });
  if (blocked.length < added.length) return "";
  const names = blocked.map((n) => n.productName).join(", ");
  return plan.lines.some((l) => l.expectedProduct && blocked.some((n) => n.productId === l.expectedProduct!.id))
    ? `Các bè nuôi ${names} của chuyến đã ghi lô, đã bỏ luống hoặc đã xong lịch làm, và không còn bè khác để thêm vào chuyến.`
    : `Chuyến không có bè nào nuôi ${names}, và không còn bè nào để thêm vào chuyến.`;
}
