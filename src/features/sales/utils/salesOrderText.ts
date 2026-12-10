import type { OrderProgress, OrderSource, SalesOrderLine } from "@/features/sales/models/SalesOrder";
import type { Tone } from "@/models/UI";
import { isCageUnit } from "@/features/sales/utils/orderForm";
import { num } from "@/utils/format";

/** Tên trạng thái của đơn như bản web; trạng thái lạ thì dùng tên máy chủ gửi. */
const STATUS_TEXT: Record<number, { text: string; tone: Tone }> = {
  4401: { text: "Phiếu tạm", tone: "neutral" },
  4402: { text: "Đang giao", tone: "warning" },
  4403: { text: "Hoàn thành", tone: "success" },
  4404: { text: "Đã hủy", tone: "danger" },
};
export const orderStatus = (statusId: number, fallback: string) => STATUS_TEXT[statusId] ?? { text: fallback, tone: "neutral" as Tone };

export const SOURCE_TEXT: Record<OrderSource, string> = { App: "Ứng dụng", Phone: "Điện thoại", AtPort: "Tại cảng" };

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
