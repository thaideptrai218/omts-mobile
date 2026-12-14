import type { LotOrderRefs, SalesOrderClosed, SalesOrderFilter, SalesOrderOptionPage, SalesOrderPage, SalesOrderSaved, SalesOrderView, SaveSalesOrder } from "@/features/sales/models/SalesOrder";
import type { OrderProduct, SalesProduct } from "@/features/sales/models/SalesProduct";

import { listSalesProducts } from "@/features/sales/services/salesService";
import { withEstimatedCage } from "@/features/sales/utils/orderForm";
import { api } from "@/services/httpClient";

/** Trạng thái của đơn (`StatusIds.SalesOrder` của backend). */
export const ORDER_STATUS = { draft: 4401, delivering: 4402, completed: 4403, cancelled: 4404 } as const;

/** Đơn còn mở: Phiếu tạm và Đang giao. */
const OPEN_ORDERS = [ORDER_STATUS.draft, ORDER_STATUS.delivering];
const FILTER_STATUSES: Record<SalesOrderFilter, number[]> = {
  open: OPEN_ORDERS,
  completed: [ORDER_STATUS.completed],
  cancelled: [ORDER_STATUS.cancelled],
  all: [],
};
/** Sản phẩm đang dùng (`StatusIds.Usage.InUse`). */
const PRODUCT_IN_USE = 101;

const statusQuery = (ids: number[]) => ids.map((id) => `statusIds=${id}&`).join("");
const searchQuery = (search: string) => (search ? `&search=${encodeURIComponent(search)}` : "");

/** Các đơn còn mở, mới nhất trước; `search` tìm theo mã đơn, tên hoặc số điện thoại khách. Backend kiểm tra lại đơn khi gắn vào phiếu cân. */
export const openSalesOrders = (search: string) =>
  api<SalesOrderOptionPage>(`/api/sales-orders?${statusQuery(OPEN_ORDERS)}sortBy=code&sortDir=desc&page=1&pageSize=100${searchQuery(search)}`);

/** Id các đơn mà kế hoạch thu hoạch của lô phục vụ; rỗng khi lô ngoài kế hoạch. */
export const planOrderIds = (lotId: string) =>
  api<LotOrderRefs>(`/api/harvest-lots/${lotId}`).then((lot) => (lot.references?.salesOrders ?? []).map((order) => order.id));

/** Danh sách đơn đặt hàng, mã mới nhất trước; `search` tìm theo mã đơn, mã hóa đơn, mã, tên hoặc số điện thoại khách. */
export const listSalesOrders = (filter: SalesOrderFilter, search: string, page = 1) =>
  api<SalesOrderPage>(`/api/sales-orders?${statusQuery(FILTER_STATUSES[filter])}sortBy=code&sortDir=desc&page=${page}&pageSize=20${searchQuery(search)}`);

export const getSalesOrder = (id: string) => api<SalesOrderView>(`/api/sales-orders/${id}`);

/**
 * Lưu đơn mới (Phiếu tạm). 409 MSG-SALE-10 hỏi Chủ HTX đã đồng ý giá khác bảng giá hay khoản giảm giá chưa: gửi lại cùng thân với cờ
 * máy chủ nêu. Gửi lại cùng `deduplicationKey` thì máy chủ trả đơn đã lưu, không tạo đơn thứ hai.
 */
export const createSalesOrder = (body: SaveSalesOrder) => api<SalesOrderSaved>("/api/sales-orders", { method: "POST", body });

/** Sửa đơn còn mở: gửi lại toàn bộ form, các dòng được thay hết. 409 MSG-ORDER-03 khi số lượng thấp hơn số đã giao. */
export const updateSalesOrder = (order: Pick<SalesOrderView, "id" | "rowVersion">, body: SaveSalesOrder) =>
  api<SalesOrderSaved>(`/api/sales-orders/${order.id}`, { method: "PUT", body: { ...body, rowVersion: order.rowVersion } });

/** Kết thúc đơn đang giao dù chưa giao đủ: đơn thành Hoàn thành, tiền ứng còn lại thành tín dụng của khách. */
export const finishSalesOrder = (order: Pick<SalesOrderView, "id" | "rowVersion">) =>
  api<SalesOrderClosed>(`/api/sales-orders/${order.id}/finish`, { method: "POST", body: { rowVersion: order.rowVersion } });

/** Hủy đơn còn mở, bắt buộc có lý do. 409 MSG-ORDER-01 khi đơn còn hóa đơn chưa hủy. */
export const cancelSalesOrder = (order: Pick<SalesOrderView, "id" | "rowVersion">, reason: string) =>
  api<SalesOrderClosed>(`/api/sales-orders/${order.id}/cancel`, { method: "POST", body: { reason, rowVersion: order.rowVersion } });

/**
 * Sản phẩm đang bán kèm đơn vị và giá niêm yết, để chọn khi tạo đơn; sản phẩm chưa có đơn vị Lồng được thêm Lồng ước tính để vẫn đặt theo lồng.
 * Số kg mỗi lồng chỉ Chủ HTX đọc được; không đọc được thì sản phẩm đó đặt theo kg như cũ.
 */
export async function listOrderProducts(includeCageEstimate = true): Promise<OrderProduct[]> {
  const estimates: Promise<SalesProduct[]> = includeCageEstimate ? listSalesProducts(true).catch(() => []) : Promise.resolve([]);
  const [rows, cages] = await Promise.all([
    api<OrderProduct[]>("/api/products"),
    estimates,
  ]);
  const kgPerCage = new Map(cages.map((product) => [product.id, product.kgPerCage]));
  return rows
    .filter((product) => product.statusId === PRODUCT_IN_USE && product.units.length > 0)
    .map((product) => withEstimatedCage(product, kgPerCage.get(product.id)));
}
