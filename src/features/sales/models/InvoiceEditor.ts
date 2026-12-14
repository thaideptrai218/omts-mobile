import type { SalesInvoice } from "@/features/sales/models/SalesInvoice";

/** Kg còn lại của một sản phẩm trên lô; `freeKg` đã trừ phần giữ cho phiếu cân của các đơn khác đang mở. */
export type LotProductStock = { productId: string; productName: string; remainingKg: number; freeKg?: number | null };

/** Một lô còn bán được (`GET api/harvest-lots/for-sale`). `suggested`: lô thu theo kế hoạch của chính đơn đang lập hóa đơn. */
export type LotForSale = {
  id: string;
  lotCode: string;
  raftCode: string;
  zoneName: string;
  harvestDate: string;
  remainingKg: number;
  freeKg?: number | null;
  products?: LotProductStock[];
  harvestPlanCode?: string | null;
  suggested?: boolean | null;
};

/** Phiếu cân của đơn. `canInvoice`: đã cân xong, thương lái đã đồng ý (nếu có) và chưa lập hóa đơn. */
export type OrderSheet = {
  sheetId: string;
  sheetCode: string;
  lotId: string;
  lotCode: string;
  cageCount: number;
  weighedKg?: number | null;
  products: { productId: string; productName?: string | null; kg: number }[];
  stage?: string | null;
  invoiceCode?: string | null;
  canInvoice: boolean;
};

export type LotsForSale = { lots: LotForSale[]; orderSheets?: OrderSheet[] };

/** Một dòng của hóa đơn gợi ý: phần còn phải giao của một dòng đơn, theo giá và đơn vị của đơn. */
export type InvoiceProposalLine = {
  salesOrderLineId: string;
  productId: string;
  productName: string;
  unitId: string;
  unitName: string;
  factor: number;
  orderedQuantity: number;
  deliveredQuantity: number;
  quantity: number;
  unitPrice: number;
  suggestedLotId?: string | null;
  suggestedLotCode?: string | null;
  vatRateName?: string | null;
  vatPercent?: number | null;
};

/** Hóa đơn gợi ý của một đơn (`GET api/sales-orders/{id}/invoice-draft`); máy chủ chưa lưu gì. */
export type InvoiceProposal = {
  order: { id: string; code: string; statusId: number };
  customer: { id: string; name: string; phoneNumber: string | null } | null;
  walkInCustomer: boolean;
  lines: InvoiceProposalLine[];
  subtotal: number;
  /** Giảm giá của cả đơn, và phần của hóa đơn này theo tỷ lệ tiền hàng. */
  orderDiscount: number;
  discountShare: number;
  advanceLeft?: number;
  nextCode?: string | null;
};

/**
 * Một dòng trên form hóa đơn: một sản phẩm lấy từ một lô (hoặc một phiếu cân). Số lượng và kg giữ nguyên chữ người dùng gõ. `unitId` null là dòng của hóa đơn cũ tính
 * theo kg. `referencePrice` là giá để so: giá của đơn, hoặc giá niêm yết của hàng thêm ngoài đơn. Dòng lấy từ phiếu cân thì kg khóa theo phiếu.
 */
export type InvoiceLineDraft = {
  key: string;
  lineId: string | null;
  orderLineId: string | null;
  productId: string;
  productName: string;
  unitId: string | null;
  unitName: string;
  factor: number;
  quantity: string;
  kg: string;
  lotId: string;
  lotCode: string;
  sheetId: string | null;
  sheetCode: string | null;
  unitPrice: string;
  referencePrice: number | null;
  ordered: number | null;
  delivered: number | null;
  vatName: string | null;
  vatPercent: number | null;
};

/** Các dòng của cùng một hàng trên hóa đơn (một dòng đơn, hoặc một sản phẩm ngoài đơn), mỗi dòng một lô. */
export type InvoiceLineGroup = { key: string; lines: InvoiceLineDraft[] };

/** Khách trả tiền mặt đủ, hay còn lại ghi nợ. */
export type InvoicePayMode = "cash" | "later";

export type InvoiceForm = {
  lines: InvoiceLineDraft[];
  note: string;
  discount: string;
  otherCharges: string;
  /** Tiền mặt khách đưa; để trống khi trả tiền mặt là trả đủ. */
  cash: string;
  payMode: InvoicePayMode;
  walkIn: boolean;
};

export type InvoiceTotals = {
  subtotal: number;
  vatTotal: number;
  discount: number;
  otherCharges: number;
  total: number;
  /** Tiền ứng của đơn trừ vào hóa đơn, còn phải thu, tiền mặt, phần ghi nợ, tiền thừa. */
  advance: number;
  due: number;
  cash: number;
  rest: number;
  extra: number;
};

/** Trả lời các câu hỏi của máy chủ trong lần lưu này (Chủ HTX đã đồng ý giá của dòng nào, giảm giá, cho nợ...). */
export type InvoiceAnswers = { priceLines: number[]; discount: boolean; payLater: boolean; subtract: boolean | null; owedBack: boolean };

/** Câu hỏi của máy chủ (409 có `confirmationField`). `no` có chữ thì trả lời "không" cũng là một câu trả lời, không phải quay lại sửa. */
export type InvoiceQuestion = { field: string; title: string; text: string; yes: string; no: string | null };

export type InvoiceLineBody = {
  productId: string;
  harvestLotId: string;
  kg: number;
  unitPrice: number;
  salesOrderLineId?: string;
  weighingSheetId?: string;
  unitId?: string;
  quantity?: number;
  priceDecidedByOwner?: boolean;
};

export type CreateInvoiceBody = {
  salesOrderId: string;
  code: null;
  note: string | null;
  lines: InvoiceLineBody[];
  discount: number | null;
  discountDecidedByOwner: boolean;
  otherCharges: number | null;
  payment: { cashAmount: number; rest: "None" | "PayLater"; subtractExtraFromDebt: boolean | null; payLaterOwnerAgreed: boolean };
  deduplicationKey: string;
};

export type UpdateInvoiceBody = {
  rowVersion: string;
  code: string;
  note: string;
  lines: InvoiceLineBody[];
  discount: number;
  discountDecidedByOwner: boolean;
  otherCharges: number;
  confirmOwedBack?: boolean;
};

/** Hóa đơn vừa lập: tiền thừa trả khách, tiền thừa trừ vào nợ cũ, và đơn còn giao tiếp hay kết thúc được. */
export type InvoiceSaved = {
  invoice: SalesInvoice;
  change: number;
  subtractedFromDebt: number;
  order: { id: string; code: string; canFinish: boolean } | null;
};

export type CashGivenBack = { paymentId: string; givenBack: boolean };

/** Thân hủy hóa đơn; ba trường cuối là trả lời câu hỏi của máy chủ. */
export type CancelInvoiceBody = {
  reason: string;
  rowVersion: string;
  confirmOwedBack?: boolean;
  customerId?: string;
  cashGivenBack?: CashGivenBack[];
};

/** Câu hỏi khi hủy hóa đơn: HTX sẽ nợ lại khách, cần hồ sơ người mua, hoặc tiền mặt đang chờ xác nhận đã trả lại chưa. */
export type InvoiceCancelQuestion = { field: "confirmOwedBack" | "customerId" | "cashGivenBack"; title: string; text: string; paymentId: string | null };
