import type { AcceptPurchaseRequest, CounterPurchaseRequest, CustomerPurchaseDraft, MyPurchases, ProposePurchaseRequest, PurchaseEstimateDraft, PurchaseDraft, PurchaseFilter, PurchaseRequest, PurchaseRequestEstimate, PurchaseRequestRecorded, PurchaseRequestSaved, TraderPurchaseRequest } from "@/features/sales/models/PurchaseRequest";
import type { SalesProduct, SaveSalesProduct } from "@/features/sales/models/SalesProduct";
import type { Paged } from "@/models/Pagination";
import { newOperationId } from "@/utils/operationId";

import { api } from "@/services/httpClient";

import { parseNumber, todayIso } from "@/utils/format";
export const listSalesProducts = (all = false) => api<SalesProduct[]>(`/api/sales-products?includeUnavailable=${all}`);
export const saveSalesProduct = (id: string | null, body: SaveSalesProduct) =>
  api<SalesProduct>(`/api/sales-products${id ? "/" + id : ""}`, { method: id ? "PUT" : "POST", body });
/** Mã trạng thái của yêu cầu mua trong danh mục trạng thái. "Đã giao đủ" không có mã riêng: là `fulfilled` của đơn Đã chấp nhận. */
/** 3206: Chủ HTX đã lập đơn đặt hàng từ yêu cầu, yêu cầu kết thúc và đơn đi tiếp. 3207: Chủ HTX đề xuất số lồng hoặc giá khác, chờ thương lái đồng ý (quyết định 29/11/2026). */
export const PURCHASE_STATUS = { awaitingResponse: 3201, accepted: 3202, declined: 3203, cancelled: 3204, awaitingStaff: 3205, ordered: 3206, awaitingTraderAgreement: 3207 } as const;
/** Chủ HTX còn trả lời được (BR-SALE-02): chờ phản hồi, hoặc đang chờ nhân viên đồng ý ca. */
export const isAwaitingAnswer = (statusId: number) => statusId === PURCHASE_STATUS.awaitingResponse || statusId === PURCHASE_STATUS.awaitingStaff;

const staff = "/api/purchase-requests";
const mine = "/api/me/purchase-requests";
/** Danh sách của nhân viên: chờ phản hồi trước, rồi mới nhất trước. */
export const listPurchaseRequests = (filter: PurchaseFilter, page = 1) =>
  api<Paged<PurchaseRequest>>(`${staff}?${filter === "all" ? "" : `statusId=${PURCHASE_STATUS[filter]}&`}page=${page}&pageSize=20`);
export const getPurchaseRequest = (id: string) => api<PurchaseRequest>(`${staff}/${id}`);
/** Mua hàng của tôi (SALE-10): mới nhất trước, không lọc theo trạng thái. */
export const listMyPurchases = (page = 1) => api<MyPurchases>(`/api/me/purchases?page=${page}&pageSize=20`);
export const getMyPurchaseRequest = (id: string) => api<TraderPurchaseRequest>(`${mine}/${id}`);
/** Gửi lại cùng `clientOperationId` thì server trả yêu cầu đã lưu (`replayed`), không tạo yêu cầu thứ hai. */
const draftBody = (draft: PurchaseDraft) => ({
  productId: draft.productId, requestedCages: Number(draft.cages.trim()), pricePerKg: wholePrice(draft.pricePerKg), pickupDate: draft.pickupDate,
  note: draft.note.trim(), clientOperationId: draft.clientOperationId,
});
export const submitPurchaseRequest = (draft: PurchaseDraft) => api<PurchaseRequestSaved>(mine, { method: "POST", body: draftBody(draft) });
/** Chủ HTX lập yêu cầu thay khách gọi điện hoặc đến tận nơi (OMTS-223). */
export const recordCustomerPurchaseRequest = (draft: CustomerPurchaseDraft) =>
  api<PurchaseRequestRecorded>(staff, { method: "POST", body: { ...draftBody(draft), customerId: draft.customerId } });
/** Chủ HTX hủy yêu cầu do chính mình lập: lý do bắt buộc. */
export const cancelRecordedPurchaseRequest = (row: PurchaseRequest, reason: string) =>
  api<PurchaseRequest>(`${staff}/${row.id}/cancel`, { method: "POST", body: { reason, rowVersion: row.rowVersion } });
/** Chủ HTX đề xuất số lồng, giá mỗi kg, ngày nhận khác, cả khi đã có kế hoạch; yêu cầu chờ thương lái trả lời. */
export const proposePurchaseRequest = (row: PurchaseRequest, body: ProposePurchaseRequest) =>
  api<PurchaseRequest>(`${staff}/${row.id}/propose`, { method: "POST", body: { ...body, rowVersion: row.rowVersion } });
/** Thương lái đồng ý đề xuất: điều kiện mới thành điều kiện của yêu cầu. */
export const agreeToProposal = (row: TraderPurchaseRequest) =>
  api<TraderPurchaseRequest>(`${mine}/${row.id}/agree`, { method: "POST", body: { rowVersion: row.rowVersion } });
/** Thương lái gửi lại điều kiện khác cho đề xuất: điều kiện đó thay điều kiện cũ, yêu cầu quay về chờ HTX phản hồi. */
export const counterProposal = (row: TraderPurchaseRequest, body: CounterPurchaseRequest) =>
  api<TraderPurchaseRequest>(`${mine}/${row.id}/counter`, { method: "POST", body: { ...body, rowVersion: row.rowVersion } });
/** Thương lái từ chối đề xuất: yêu cầu bị hủy. */
export const refuseProposal = (row: TraderPurchaseRequest, reason: string) =>
  api<TraderPurchaseRequest>(`${mine}/${row.id}/refuse`, { method: "POST", body: { reason, rowVersion: row.rowVersion } });
export const cancelPurchaseRequest = (row: TraderPurchaseRequest, reason: string) =>
  api<TraderPurchaseRequest>(`${mine}/${row.id}/cancel`, { method: "POST", body: { reason, rowVersion: row.rowVersion } });
/** Chủ HTX nhận đơn: kế hoạch ngày làm thu hoạch của yêu cầu phải đủ người, số lồng không quá số đã thống nhất. */
export const acceptPurchaseRequest = (row: PurchaseRequest, body: AcceptPurchaseRequest) =>
  api<PurchaseRequest>(`${staff}/${row.id}/accept`, { method: "POST", body: { ...body, rowVersion: row.rowVersion } });
/** Chủ HTX từ chối đơn: lý do (ghi chú) bắt buộc. */
export const declinePurchaseRequest = (row: PurchaseRequest, note: string) =>
  api<PurchaseRequest>(`${staff}/${row.id}/decline`, { method: "POST", body: { note, rowVersion: row.rowVersion } });
export const newPurchaseDraft = (): PurchaseDraft => ({ productId: "", cages: "", pricePerKg: "", pickupDate: todayIso(), note: "", clientOperationId: newOperationId() });
/** Số lồng là số nguyên; không dùng bộ đọc tiền hoặc làm tròn số thập phân. */
export function wholeCages(text: string): number | null {
  const value = text.trim(); const n = Number(value);
  return /^\d+$/.test(value) && Number.isSafeInteger(n) && n > 0 && n <= 2147483647 ? n : null;
}
/** Giá mỗi kg là số đồng nguyên lớn hơn 0 (chấp nhận "35.000"); null khi không hợp lệ. */
export function wholePrice(text: string): number | null {
  const n = parseNumber(text);
  return n !== null && Number.isInteger(n) && n > 0 && n <= 999_999_999_999 ? n : null;
}
export function pickupDateError(value: string): string {
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value)
    return "Vui lòng chọn ngày nhận hợp lệ.";
  return value < todayIso() ? "Ngày nhận không được trước hôm nay." : "";
}
export function validatePurchaseDraft(draft: PurchaseDraft, products: SalesProduct[]): string {
  if (!products.some(p => p.id === draft.productId && p.availableForPurchase)) return "Vui lòng chọn sản phẩm đang bán.";
  if (wholeCages(draft.cages) === null) return "Số lồng phải là số nguyên lớn hơn 0.";
  if (wholePrice(draft.pricePerKg) === null) return "Nhập giá mỗi kg bằng số đồng lớn hơn 0.";
  return pickupDateError(draft.pickupDate) || (draft.note.length > 500 ? "Ghi chú tối đa 500 ký tự." : "");
}
/**
 * Số kg và thành tiền ước tính trên form, trước khi gửi (quyết định 29/11/2026): số lồng nhân số kg một lồng của sản phẩm, thành tiền theo giá mỗi kg.
 * Null khi chưa đủ số để tính. Sau khi gửi thì đọc `estimate` của yêu cầu, không tự tính lại.
 */
export function estimateOf(cages: string, kgPerCage: number | null | undefined, pricePerKg: string): PurchaseEstimateDraft | null {
  const count = wholeCages(cages);
  return count === null || !kgPerCage ? null : estimateFor(count, kgPerCage, wholePrice(pricePerKg));
}
/** Cùng cách tính với `estimate` của server: kg làm tròn 3 chữ số thập phân, thành tiền làm tròn tới đồng. */
function estimateFor(cages: number, kgPerCage: number, pricePerKg: number | null): PurchaseRequestEstimate {
  const kg = Math.round(cages * kgPerCage * 1000) / 1000;
  return { kgPerCage, kg, amount: pricePerKg === null ? null : Math.round(kg * pricePerKg) };
}
/**
 * Số kg và thành tiền nếu thương lái đồng ý đề xuất của HTX: số lồng đề xuất nhân số kg một lồng server đã trả trong `estimate`, theo giá đề xuất.
 * Null khi không có đề xuất đang chờ trả lời (đề xuất đã đồng ý thì đã thành điều kiện hiện tại, `estimate` đã tính theo nó) hoặc server không có `estimate`.
 */
export function proposalEstimate(row: PurchaseRequest | TraderPurchaseRequest): PurchaseRequestEstimate | null {
  return row.proposal && !row.proposal.agreedAt && row.estimate ? estimateFor(row.proposal.cages, row.estimate.kgPerCage, row.proposal.pricePerKg) : null;
}
/**
 * Ngày cuối cùng được lập kế hoạch thu hoạch cho yêu cầu: ngày giao đã chốt, không thì ngày đang áp dụng; khi đang chờ thương lái trả lời đề xuất
 * thì cũng không sau ngày của đề xuất (giống `LastHarvestDay` của backend).
 */
export function lastHarvestDay(row: PurchaseRequest): string {
  const day = row.response?.pickupDate ?? row.agreedPickupDate ?? row.pickupDate;
  const proposed = row.statusId === PURCHASE_STATUS.awaitingTraderAgreement ? row.proposal?.pickupDate : undefined;
  return proposed && proposed < day ? proposed : day;
}
/** Lập được kế hoạch thu hoạch cho yêu cầu: Chủ HTX còn trả lời được, hoặc đang chờ thương lái trả lời đề xuất. */
export const allowsHarvestPlan = (statusId: number) => isAwaitingAnswer(statusId) || statusId === PURCHASE_STATUS.awaitingTraderAgreement;
