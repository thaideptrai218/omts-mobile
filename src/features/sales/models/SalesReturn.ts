import type { QualityClaimOffer } from "@/features/claims/models/QualityClaim";
import type { Paged } from "@/models/Pagination";

/** CLAIM-03 (BR-CLAIM-03): mỗi dòng hàng trả về được bán lại (`BackForSale`) hoặc bỏ đi (`ThrownAway`), Chủ HTX xem hàng rồi quyết. */
export type SalesReturnOutcome = "BackForSale" | "ThrownAway";

/** Một dòng của hóa đơn trên màn trả hàng: sản phẩm, lô, kg và tiền. */
export type SalesReturnPreviewLine = {
  invoiceLineId: string;
  lineNumber: number;
  productName: string;
  harvestLotId: string;
  lotCode: string;
  lotStatusId: number;
  lotStatus: string;
  kg: number;
  unitPrice: number;
  amount: number;
};

/**
 * Màn trả hàng trước khi lưu (SCR-CLAIM-03). `debtPart` là phần trừ công nợ, `refundPart` là phần có thể chi trả lại khách.
 * `rowVersion` là của hóa đơn, gửi lại khi lưu. Với khách lẻ, máy chủ chỉ tính phần tiền khi đã chọn hồ sơ khách.
 */
export type SalesReturnPreview = {
  invoiceId: string;
  invoiceCode: string;
  rowVersion: string;
  requiresCustomer: boolean;
  customer: { id: string; name: string } | null;
  lines: SalesReturnPreviewLine[];
  value: number;
  customerDebt: number | null;
  debtAfter: number | null;
  owedBackAfter: number;
  ownerMustAgree: boolean;
  debtPart: number | null;
  refundPart: number | null;
  defaultOutcome: SalesReturnOutcome;
  qualityClaims?: SalesReturnPreviewClaim[];
};

export type SalesReturnRef = { id: string; code: string };

export type SalesReturnPreviewClaim = SalesReturnRef & { statusId: number; offer: QualityClaimOffer | null };

/**
 * Câu trả lời cho MSG-HARVEST-02: hàu trả về của lô bị bỏ mà lô còn đang bán. Còn bán tiếp (`stillForSale`), hoặc đóng lô ngay với phần chưa bán
 * (`leftoverKg`) và lý do (`Unsold` không bán được, `Spoiled` hư hỏng) khi phần đó lớn hơn 0.
 */
export type ThrownAwayLotAnswer = {
  harvestLotId: string;
  stillForSale: boolean;
  leftoverKg: number | null;
  closeReason: "Unsold" | "Spoiled" | null;
};

/** Câu hỏi MSG-HARVEST-02 server gửi kèm 409: lô nào, bao nhiêu kg bị bỏ, lô còn bao nhiêu kg. */
export type ThrownAwayLotQuestion = {
  harvestLotId: string;
  lotCode: string;
  discardedKg: number;
  remainingKg: number;
};

export type SalesReturnRefundMethod = "Cash" | "OtherTransfer";

export type SalesReturnRefund = { method: SalesReturnRefundMethod; bankReference?: string };

/** CLAIM-03: trả toàn bộ hóa đơn. Luồng khiếu nại bỏ `refund` để Kế toán xử lý phần HTX nợ lại (BF-05.1). */
export type CreateSalesReturn = {
  reason: string;
  rowVersion: string;
  lines: { invoiceLineId: string; outcome: SalesReturnOutcome }[];
  qualityClaimId?: string;
  customerId?: string;
  ownerAgreed?: boolean;
  refund?: SalesReturnRefund;
  thrownAwayLots: ThrownAwayLotAnswer[];
};

export type SalesReturnSaved = {
  return: SalesReturnDetail;
  debtAfter: number;
  owedBack: number;
  message: string;
  messageCode: string;
};

/** Phiếu trả trong chi tiết hóa đơn, gồm cả phiếu đã hủy. */
export type SalesInvoiceReturn = SalesReturnRef & {
  returnDate: string;
  value: number;
  statusId: number;
  reason: string;
};

export type SalesReturnCustomer = SalesReturnRef & { name: string };

export type SalesReturnDetail = SalesInvoiceReturn & {
  invoiceId: string;
  invoiceCode: string;
  customer: SalesReturnCustomer | null;
  salesOrder: SalesReturnRef | null;
  qualityClaim: SalesReturnRef | null;
  zoneCode: string;
  recordedBy: { id: string; name: string };
  lines: SalesReturnLine[];
  lots: SalesReturnLot[];
  backForSaleKg: number;
  discardedKg: number;
  debtPart?: number | null;
  refundPart?: number | null;
  voucherCode: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  canCancel: boolean;
  rowVersion: string;
};

export type SalesReturnLine = {
  invoiceLineId: string;
  productName: string | null;
  productCode: string | null;
  harvestLotId: string;
  lotCode: string;
  returnedKg: number;
  outcome: SalesReturnOutcome;
  discardedKg: number;
};

export type SalesReturnLot = {
  harvestLotId: string;
  lotCode: string;
  remainingKg: number;
  remainingAfterCancelKg: number;
};

export type CancelSalesReturn = { reason: string; rowVersion: string; confirmNegativeRemaining?: boolean };

export type SalesReturnRow = SalesReturnRef & {
  returnDate: string;
  invoiceCode: string;
  customer: SalesReturnCustomer | null;
  zoneCode: string;
  value: number;
  statusId: number;
  backForSaleKg: number;
  discardedKg: number;
};

export type SalesReturnList = Paged<SalesReturnRow>;
