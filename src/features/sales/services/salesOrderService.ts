import type { LotOrderRefs, SalesOrderOptionPage } from "@/features/sales/models/SalesOrder";

import { api } from "@/services/httpClient";

/** Đơn còn mở của backend (`StatusIds.SalesOrder`): Phiếu tạm và Đang giao hàng. */
const OPEN_ORDERS = [4401, 4402];

/** Các đơn còn mở, mới nhất trước; `search` tìm theo mã đơn, tên hoặc số điện thoại khách. Backend kiểm tra lại đơn khi gắn vào phiếu cân. */
export const openSalesOrders = (search: string) => {
  const statuses = OPEN_ORDERS.map((id) => `statusIds=${id}`).join("&");
  return api<SalesOrderOptionPage>(`/api/sales-orders?${statuses}&sortBy=code&sortDir=desc&page=1&pageSize=100${search ? `&search=${encodeURIComponent(search)}` : ""}`);
};

/** Id các đơn mà kế hoạch thu hoạch của lô phục vụ; rỗng khi lô ngoài kế hoạch. */
export const planOrderIds = (lotId: string) =>
  api<LotOrderRefs>(`/api/harvest-lots/${lotId}`).then((lot) => (lot.references?.salesOrders ?? []).map((order) => order.id));
