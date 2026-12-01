import type { CreateSalesPriceAdjustment, SalesPriceAdjustmentPreview, SalesPriceAdjustmentSaved } from "@/features/sales/models/SalesPriceAdjustment";
import type { CreateSalesReturn, SalesReturnPreview, SalesReturnSaved, ThrownAwayLotQuestion } from "@/features/sales/models/SalesReturn";

import { api } from "@/services/httpClient";
import { ApiError } from "@/services/errors";

// Chủ HTX thực hiện khiếu nại đã thống nhất (BF-05.1): nhận hàu trả về và lập phiếu trả hàng (CLAIM-03), hoặc ghi phiếu giảm giá cả hóa đơn.
// Không gửi `refund`: phần HTX nợ lại thương lái để Kế toán trả lại hoặc trừ vào đơn sau.

/** Hóa đơn trên màn trả hàng: dòng hàng, giá trị và phần trừ công nợ. */
export const salesReturnPreview = (invoiceId: string) => api<SalesReturnPreview>(`/api/sales-invoices/${invoiceId}/sales-return/preview`);

/** Lưu phiếu trả hàng của khiếu nại; server có thể hỏi lại từng lô (MSG-HARVEST-02, xem `thrownAwayLotQuestion`). */
export const createSalesReturn = (invoiceId: string, body: CreateSalesReturn) =>
  api<SalesReturnSaved>(`/api/sales-invoices/${invoiceId}/sales-return`, { method: "POST", body });

/** Câu hỏi MSG-HARVEST-02 trong lỗi 409 khi lưu phiếu trả hàng; null nếu lỗi là chuyện khác. */
export function thrownAwayLotQuestion(error: unknown): ThrownAwayLotQuestion | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const d = error.details;
  if (d.confirmationField !== "thrownAwayLots" || typeof d.harvestLotId !== "string") return null;
  return {
    harvestLotId: d.harvestLotId,
    lotCode: typeof d.lotCode === "string" ? d.lotCode : "",
    discardedKg: Number(d.discardedKg ?? 0),
    remainingKg: Number(d.remainingKg ?? 0),
  };
}

/** Phiếu giảm giá trước khi lưu, theo mức của khiếu nại. */
export const priceAdjustmentPreview = (claimId: string) =>
  api<SalesPriceAdjustmentPreview>(`/api/sales-price-adjustments/preview?claimId=${encodeURIComponent(claimId)}`);

export const createPriceAdjustment = (body: CreateSalesPriceAdjustment) =>
  api<SalesPriceAdjustmentSaved>("/api/sales-price-adjustments", { method: "POST", body });
