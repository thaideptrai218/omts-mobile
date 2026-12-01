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
 * Màn trả hàng trước khi lưu (SCR-CLAIM-03). `debtPart` là phần trừ vào công nợ của thương lái; `refundPart` là phần công nợ không trừ hết, HTX nợ lại
 * thương lái và Kế toán xử lý (BF-05.1). `rowVersion` là của hóa đơn, gửi lại khi lưu.
 */
export type SalesReturnPreview = {
  invoiceId: string;
  invoiceCode: string;
  rowVersion: string;
  requiresCustomer: boolean;
  lines: SalesReturnPreviewLine[];
  value: number;
  customerDebt: number | null;
  ownerMustAgree: boolean;
  debtPart: number | null;
  refundPart: number | null;
  defaultOutcome: SalesReturnOutcome;
};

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

/** Lưu phiếu trả hàng cho khiếu nại. Không gửi `refund`: phần HTX nợ lại thương lái để Kế toán xử lý (BF-05.1). */
export type CreateSalesReturn = {
  reason: string;
  rowVersion: string;
  lines: { invoiceLineId: string; outcome: SalesReturnOutcome }[];
  qualityClaimId: string;
  thrownAwayLots: ThrownAwayLotAnswer[];
};

export type SalesReturnSaved = {
  return: { id: string; code: string; value: number; debtPart: number; refundPart: number };
  debtAfter: number;
  owedBack: number;
  message: string;
  messageCode: string;
};
