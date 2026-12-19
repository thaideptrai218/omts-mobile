import type { OrderProgress, OrderSource, SalesOrderLine, SalesOrderView } from "@/features/sales/models/SalesOrder";
import type { Tone } from "@/models/UI";
import { isCageUnit } from "@/features/sales/utils/orderForm";
import { money, num } from "@/utils/format";

/** Tên trạng thái của đơn như bản web; trạng thái lạ thì dùng tên máy chủ gửi. */
const STATUS_TEXT: Record<number, { text: string; tone: Tone }> = {
  4401: { text: "Phiếu tạm", tone: "neutral" },
  4402: { text: "Đang giao", tone: "warning" },
  4403: { text: "Hoàn thành", tone: "success" },
  4404: { text: "Đã hủy", tone: "danger" },
};
export const orderStatus = (statusId: number, fallback: string) => STATUS_TEXT[statusId] ?? { text: fallback, tone: "neutral" as Tone };

export const SOURCE_TEXT: Record<OrderSource, string> = { Web: "Trên web", App: "Ứng dụng", Phone: "Điện thoại", AtPort: "Tại cảng" };

/** Kế hoạch thu hoạch đã hủy (`StatusIds.HarvestPlan.Cancelled`). */
const PLAN_CANCELLED = 4205;

/** Điều cần biết trước khi hủy đơn: đơn chuyển đi đâu, và những thứ đi kèm mà máy chủ không hủy theo. */
export function cancelOrderNotes(order: Pick<SalesOrderView, "advanceLeft" | "harvestPlans" | "purchaseRequest">): string {
  const plans = order.harvestPlans.filter((plan) => plan.statusId !== PLAN_CANCELLED).map((plan) => plan.code).join(", ");
  return [
    "Đơn chuyển sang mục Đã hủy và không mở lại được.",
    plans && `Kế hoạch thu hoạch ${plans} không tự hủy theo.`,
    order.purchaseRequest && "Yêu cầu mua của thương lái không tự hủy theo.",
    order.advanceLeft > 0 && `Tiền khách ứng trước ${money(order.advanceLeft)} được giữ lại cho khách.`,
  ].filter(Boolean).join(" ");
}

/** Khách của đơn: "Khách lẻ" khi không có hồ sơ. */
export const orderCustomerName = (order: { walkInCustomer: boolean; customerName?: string | null }) =>
  order.walkInCustomer ? "Khách lẻ" : order.customerName || "—";

/**
 * Khách đặt theo lồng nhưng đơn có thể lưu bằng kg (số lồng × kg ước tính một lồng), nên luôn nói số lồng trước: "20 lồng (khoảng 200 kg)". Số kg lẻ lồng là đơn
 * đặt thẳng theo kg, thì số lồng mới là ước tính: "100 kg (khoảng 6,67 lồng)".
 */
const cagesText = (cages: number, kg: number) => (Number.isInteger(cages) ? `${num(cages, "lồng")} (khoảng ${num(kg, "kg")})` : `${num(kg, "kg")} (khoảng ${num(cages, "lồng")})`);

/** Số lượng đặt của một dòng. Không biết một lồng mấy kg thì hiện theo đơn vị của dòng. */
export function lineQuantityText(line: Pick<SalesOrderLine, "quantity" | "unitName" | "factor" | "kgPerCage">): string {
  const kg = line.quantity * line.factor;
  if (isCageUnit(line.unitName)) return line.factor > 1 ? cagesText(line.quantity, kg) : num(line.quantity, "lồng");
  return line.kgPerCage && line.unitName === "kg" ? cagesText(Math.round((kg / line.kgPerCage) * 100) / 100, kg) : num(line.quantity, line.unitName);
}

/** Số đã đặt theo một đơn vị, nói bằng lồng khi biết. */
export const orderedText = (part: OrderProgress) =>
  part.orderedCages && part.unitName === "kg" ? cagesText(part.orderedCages, part.ordered) : num(part.ordered, part.unitName);

/** "Đặt 20 lồng · đã giao 0/200 kg"; đơn đặt sẵn theo Lồng thì chỉ "Đã giao 2/5 Lồng". Rỗng khi đơn chưa có dòng nào. */
export function progressText(progress: readonly OrderProgress[]): string {
  if (!progress.length) return "";
  const delivered = `giao ${progress.map((p) => `${num(p.delivered)}/${num(p.ordered, p.unitName)}`).join(" · ")}`;
  const inCages = progress.every((p) => p.orderedCages) && progress.some((p) => !isCageUnit(p.unitName));
  return inCages ? `Đặt ${num(progress.reduce((sum, p) => sum + (p.orderedCages ?? 0), 0), "lồng")} · đã ${delivered}` : `Đã ${delivered}`;
}

/** Số lồng của các dòng cộng lại; null khi có dòng không biết một lồng mấy kg. */
function cagesOf(lines: readonly Pick<SalesOrderLine, "quantity" | "unitName" | "factor" | "kgPerCage">[]): number | null {
  let cages = 0;
  for (const line of lines) {
    if (isCageUnit(line.unitName)) cages += line.quantity;
    else if (line.kgPerCage) cages += (line.quantity * line.factor) / line.kgPerCage;
    else return null;
  }
  return Math.round(cages * 100) / 100;
}

/** Tiến độ trên màn chi tiết đơn: máy chủ chưa trả số lồng thì tính từ các dòng hàng, vì dòng hàng có sẵn số kg mỗi lồng. */
export const orderProgressText = (order: Pick<SalesOrderView, "progress"> & { lines: readonly Pick<SalesOrderLine, "quantity" | "unitName" | "factor" | "kgPerCage">[] }) =>
  progressText(order.progress.map((part) => (part.orderedCages == null ? { ...part, orderedCages: cagesOf(order.lines.filter((line) => line.unitName === part.unitName)) } : part)));
