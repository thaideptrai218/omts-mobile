/**
 * Phiếu giảm giá cả hóa đơn theo khiếu nại, trước khi lưu: số tiền đã thống nhất (`amount`, mặc định mức của khiếu nại), phần trừ vào công nợ
 * (`debtPart`) và phần công nợ không trừ hết (`refundPart`), HTX nợ lại thương lái và Kế toán xử lý (BF-05.1). `claimRowVersion` gửi lại khi lưu.
 */
export type SalesPriceAdjustmentPreview = {
  claimId: string;
  claimCode: string;
  invoiceId: string;
  invoiceCode: string;
  invoiceTotal: number;
  offerAmount: number | null;
  amount: number;
  customerDebt: number;
  debtPart: number;
  refundPart: number;
  claimRowVersion: string;
};

/** Lưu phiếu giảm giá; không gửi `refund` nên không trả tiền ngay. */
export type CreateSalesPriceAdjustment = {
  claimId: string;
  reason: string;
  rowVersion: string;
};

export type SalesPriceAdjustmentSaved = {
  adjustment: { id: string; code: string; amount: number; debtPart: number; refundPart: number; invoiceTotal: number };
  debtAfter: number;
  owedBack: number;
  message: string;
  messageCode: string;
};
