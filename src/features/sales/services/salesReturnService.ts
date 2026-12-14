import type { CancelSalesReturn, CreateSalesReturn, SalesReturnDetail, SalesReturnList, SalesReturnPreview, SalesReturnSaved } from "@/features/sales/models/SalesReturn";

import { api } from "@/services/httpClient";

/** CLAIM-03.2: gửi hồ sơ đã chọn để máy chủ tính phần tiền của hóa đơn khách lẻ. */
export function salesReturnPreview(invoiceId: string, customerId?: string) {
  const query = customerId ? `?customerId=${encodeURIComponent(customerId)}` : "";
  return api<SalesReturnPreview>(`/api/sales-invoices/${invoiceId}/sales-return/preview${query}`);
}

export const createSalesReturn = (invoiceId: string, body: CreateSalesReturn) =>
  api<SalesReturnSaved>(`/api/sales-invoices/${invoiceId}/sales-return`, { method: "POST", body });

/** CLAIM-03.3: chỉ Chủ HTX được hủy. Máy chủ kiểm tra phiên bản và có thể hỏi về số kg âm. */
export const cancelSalesReturn = (id: string, body: CancelSalesReturn) =>
  api<SalesReturnDetail>(`/api/sales-returns/${id}/cancel`, { method: "POST", body });

export const getSalesReturn = (id: string) => api<SalesReturnDetail>(`/api/sales-returns/${id}`);

/** Máy chủ tự lọc theo các vùng người dùng được xem. */
export function listSalesReturns(page: number, search: string, statusId?: number) {
  const query = new URLSearchParams({ page: String(page), pageSize: "20", sort: "returnDate", sortDir: "desc" });
  if (search.trim()) query.set("search", search.trim());
  if (statusId !== undefined) query.set("statusId", String(statusId));
  return api<SalesReturnList>(`/api/sales-returns?${query}`);
}
