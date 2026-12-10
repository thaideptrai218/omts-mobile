import type { OriginState } from "@/models/OriginState";
import type { Paged } from "@/models/Pagination";

export type SalesPaymentTerm = "PayNow" | "PayLater";

export type SalesInvoiceLine = {
  id: string;
  lineNumber: number;
  productId: string;
  productName: string;
  harvestLotId: string;
  lotCode: string;
  kg: number;
  unitPrice: number;
  listPrice: number;
  amount: number;
  soldWholeLot: boolean;
};

export type SalesInvoicePayment = {
  id: string;
  code: string;
  amount: number;
  paymentDate: string;
  status: string;
};

export type SalesInvoiceDebtEffect = {
  isPaid: boolean | null;
  covered: number;
  unpaid: number;
};

export type SalesInvoice = {
  id: string;
  code: string;
  invoicedAt: string;
  invoiceDate: string;
  zone: { id: string; code: string; name: string };
  customer: { id: string; name: string; phoneNumber: string | null } | null;
  walkInCustomer: boolean;
  purchaseRequestId: string | null;
  lines: SalesInvoiceLine[];
  totalKg: number;
  subtotal: number;
  total: number;
  paymentTerm: SalesPaymentTerm;
  statusId: number;
  status: string;
  payments: SalesInvoicePayment[];
  qrToken: string | null;
  qrUrl: string | null;
  /** Lúc trả lời câu hỏi tạo mã QR khi kết thúc bán; null là chưa kết thúc. */
  qrDecidedAt: string | null;
  deliveryStatus: string;
  debtEffect: SalesInvoiceDebtEffect;
  rowVersion: string;
};

/** Kết quả công bố nguồn gốc của một lô khi kết thúc bán. */
export type InvoiceLotOrigin = {
  harvestLotId: string;
  lotCode: string;
  originState: OriginState;
  message: string | null;
  messageCode: string | null;
};

/**
 * Trả lời của kết thúc bán và gửi lại (SALE-05 bước 11, SALE-06.1). `deliveryStatusId`: 1601 đang gửi, 1602 đã gửi, 1603 chưa gửi được. `message` (MSG-SALE-16) khi
 * không có gì để gửi (khách lẻ, khách chưa có số điện thoại); `failureCode` khi dịch vụ gửi tin Zalo từ chối (NOT_CONFIGURED, ZNS_AUTH, ZNS_-124, HTTP_500…).
 */
export type SalesInvoiceSent = {
  invoice: SalesInvoice;
  deliveryStatusId: number;
  deliveryStatus: string;
  qrUrl: string | null;
  lots: InvoiceLotOrigin[];
  message: string | null;
  messageCode: string | null;
  failureCode?: string | null;
};

export type InvoicePublishCheck = {
  invoiceId: string;
  invoiceCode: string;
  lots: InvoiceLotOrigin[];
  getsQrCode: boolean;
};

export type FinishSalesInvoice = {
  wantsQrCode: boolean;
};

export type MyInvoiceRow = {
  id: string;
  /** Ngày cuối còn gửi được khiếu nại ("2026-12-08"); vắng mặt khi backend chưa có hạn. */
  claimDeadline?: string;
  code: string;
  invoicedAt: string;
  invoiceDate: string;
  zoneName: string;
  purchaseRequestCode: string | null;
  totalKg: number;
  total: number;
  statusId: number;
  status: string;
  paymentTerm: SalesPaymentTerm;
  isPaid: boolean | null;
  unpaidAmount: number;
};

export type MyInvoiceList = {
  page: Paged<MyInvoiceRow>;
  message: string | null;
  messageCode: string | null;
};

export type MyInvoiceLine = {
  lineNumber: number;
  productName: string;
  lotCode: string;
  kg: number;
  unitPrice: number;
  amount: number;
};

export type MyInvoice = {
  id: string;
  /** Ngày cuối còn gửi được khiếu nại ("2026-12-08"); vắng mặt khi backend chưa có hạn. */
  claimDeadline?: string;
  code: string;
  invoicedAt: string;
  invoiceDate: string;
  zoneName: string;
  purchaseRequestCode: string | null;
  lines: MyInvoiceLine[];
  totalKg: number;
  total: number;
  paymentTerm: SalesPaymentTerm;
  status: string;
  isPaid: boolean | null;
  covered: number;
  unpaidAmount: number;
  qrUrl: string | null;
};
