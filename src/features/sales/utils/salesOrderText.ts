import type { OrderProgress, OrderSource } from "@/features/sales/models/SalesOrder";
import type { Tone } from "@/models/UI";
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

/** "Đã giao 2/5 Lồng · 40/100 kg"; rỗng khi đơn chưa có dòng nào. */
export const progressText = (progress: readonly OrderProgress[]) =>
  progress.length ? `Đã giao ${progress.map((p) => `${num(p.delivered)}/${num(p.ordered, p.unitName)}`).join(" · ")}` : "";
