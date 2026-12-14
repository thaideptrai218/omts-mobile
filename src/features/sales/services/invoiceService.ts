import type { CancelInvoiceBody, CreateInvoiceBody, InvoiceProposal, InvoiceSaved, LotsForSale, UpdateInvoiceBody } from "@/features/sales/models/InvoiceEditor";
import type {
  FinishSalesInvoice, InvoicePublishCheck, MyInvoice, MyInvoiceList, SalesInvoice, SalesInvoiceFilter, SalesInvoiceRow, SalesInvoiceSearch, SalesInvoiceSent,
} from "@/features/sales/models/SalesInvoice";
import type { Paged } from "@/models/Pagination";
import { api } from "@/services/httpClient";
import { todayIso } from "@/utils/format";
import { queryString } from "@/utils/queryString";

/** Trạng thái của hóa đơn (`StatusIds.SalesInvoice`). */
export const INVOICE_STATUS = { completed: 3501, cancelled: 3502 } as const;

/** Máy chủ nhận một kỳ tối đa 5 năm: danh sách lấy 5 năm gần nhất (29/02 lùi về 28/02). */
const fiveYearsAgo = (today: string) => `${Number(today.slice(0, 4)) - 5}${today.slice(4).replace("-02-29", "-02-28")}`;

/** Hóa đơn bán, mới nhất trước; `code` tìm theo mã hóa đơn. */
export function listInvoices(filter: SalesInvoiceFilter, code: string, page: number): Promise<Paged<SalesInvoiceRow>> {
  const today = todayIso();
  const query = queryString({
    from: fiveYearsAgo(today), to: today, code: code.trim(), page, pageSize: 20,
    paid: filter === "unpaid" ? false : undefined, statusId: filter === "cancelled" ? INVOICE_STATUS.cancelled : filter === "unpaid" ? INVOICE_STATUS.completed : undefined,
  });
  return api<SalesInvoiceSearch>(`/api/sales-invoices${query}`).then((result) => result.page);
}

/** Hóa đơn gợi ý của một đơn đang mở: hàng còn phải giao, giá của đơn, lô gợi ý, tiền ứng còn lại. */
export const invoiceProposal = (orderId: string) => api<InvoiceProposal>(`/api/sales-orders/${orderId}/invoice-draft`);
/** Các lô bán được cho đơn (lô thu theo kế hoạch của đơn đứng đầu) và các phiếu cân của đơn. */
export const lotsForSale = (orderId: string | null) => api<LotsForSale>(`/api/harvest-lots/for-sale${queryString({ salesOrderId: orderId })}`);
/** Lập hóa đơn từ đơn. 409 có `confirmationField` là câu hỏi: trả lời rồi gửi lại cùng thân. Cùng `deduplicationKey` thì trả hóa đơn đã lưu. */
export const createInvoice = (body: CreateInvoiceBody) => api<InvoiceSaved>("/api/sales-invoices", { method: "POST", body });
/** Sửa hóa đơn như sửa phiếu nhập: gửi lại toàn bộ; công nợ đổi đúng phần chênh lệch. */
export const updateInvoice = (id: string, body: UpdateInvoiceBody) => api<SalesInvoiceSent>(`/api/sales-invoices/${id}`, { method: "PUT", body });
/** Hủy hóa đơn (Chủ HTX): hết tính vào doanh thu và công nợ, các lô được mở lại để bán; khách nhận tin báo hủy. */
export const cancelInvoice = (id: string, body: CancelInvoiceBody) => api<SalesInvoiceSent>(`/api/sales-invoices/${id}/cancel`, { method: "POST", body });

export const getInvoice = (id: string) => api<SalesInvoice>(`/api/sales-invoices/${id}`);
/** Lô nào sẽ được công bố nguồn gốc nếu trả lời "có" cho câu hỏi tạo mã QR; không thay đổi gì. */
export const publishCheck = (id: string) => api<InvoicePublishCheck>(`/api/sales-invoices/${id}/publish-check`);
/** Kết thúc bán (SALE-05 bước 9-11): có mã QR thì công bố nguồn gốc các lô đủ thông tin và gửi hóa đơn cho thương lái. */
export const finishInvoice = (id: string, body: FinishSalesInvoice) => api<SalesInvoiceSent>(`/api/sales-invoices/${id}/finish`, { method: "POST", body });
/** Gửi lại hóa đơn cho khách với giá trị mới nhất (SALE-06.1); máy chủ trả 409 khi lần gửi trước còn đang gửi hoặc hóa đơn đã hủy. */
export const resendInvoice = (id: string) => api<SalesInvoiceSent>(`/api/sales-invoices/${id}/resend`, { method: "POST" });

export const myInvoices = (page = 1) => api<MyInvoiceList>(`/api/me/invoices?page=${page}&pageSize=20`);
export const myInvoice = (id: string) => api<MyInvoice>(`/api/me/invoices/${id}`);
