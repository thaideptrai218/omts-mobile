import type { CreateSalesPriceAdjustment, SalesPriceAdjustmentPreview, SalesPriceAdjustmentSaved } from "@/features/sales/models/SalesPriceAdjustment";

import { api } from "@/services/httpClient";

// Chủ HTX ghi phiếu giảm giá cả hóa đơn cho khiếu nại đã thống nhất (BF-05.1).
// Không gửi `refund`: phần HTX nợ lại thương lái để Kế toán trả lại hoặc trừ vào đơn sau.

/** Phiếu giảm giá trước khi lưu, theo mức của khiếu nại. */
export const priceAdjustmentPreview = (claimId: string) =>
  api<SalesPriceAdjustmentPreview>(`/api/sales-price-adjustments/preview?claimId=${encodeURIComponent(claimId)}`);

export const createPriceAdjustment = (body: CreateSalesPriceAdjustment) =>
  api<SalesPriceAdjustmentSaved>("/api/sales-price-adjustments", { method: "POST", body });
