import type { SalesInvoiceSent } from "@/features/sales/models/SalesInvoice";

/** Trạng thái gửi tin (`StatusIds.MessageDelivery` của backend). */
export const DELIVERY = { sending: 1601, sent: 1602, notSent: 1603 } as const;

/** Kết quả gửi hóa đơn cho khách: câu hiện cho người dùng, có cho "Gửi lại" không, và có phải đã gửi được không. */
export type InvoiceSendNote = { text: string; canResend: boolean; ok: boolean };

/**
 * Câu báo kết quả gửi hóa đơn cho khách qua Zalo sau "Kết thúc bán" hoặc "Gửi lại", như bản web (backend #227, 09/12/2026). Không có gì để gửi
 * (MSG-SALE-16: khách lẻ, khách chưa có số điện thoại) thì gửi lại cũng vô ích nên không cho gửi lại.
 */
export function invoiceSendNote(sent: Pick<SalesInvoiceSent, "deliveryStatusId" | "message" | "failureCode" | "invoice">): InvoiceSendNote {
  if (sent.deliveryStatusId === DELIVERY.sent) return { text: "Đã gửi hóa đơn cho khách qua Zalo.", canResend: false, ok: true };
  if (sent.deliveryStatusId === DELIVERY.sending) return { text: "Đang gửi hóa đơn cho khách qua Zalo.", canResend: false, ok: true };
  if (sent.message) {
    const text = sent.invoice.customer
      ? "Hóa đơn chưa gửi được cho khách: hồ sơ khách chưa có số điện thoại."
      : "Hóa đơn chưa gửi cho ai: đây là khách lẻ, chưa có hồ sơ khách để gửi.";
    return { text, canResend: false, ok: false };
  }
  const code = sent.failureCode ?? "";
  const text = code === "NOT_CONFIGURED" ? "Hóa đơn chưa gửi được: HTX chưa cài đặt dịch vụ gửi tin Zalo. Hãy báo Chủ HTX, rồi bấm “Gửi lại”."
    : code === "ZNS_AUTH" ? "Hóa đơn chưa gửi được: Zalo từ chối kết nối của HTX. Hãy báo Chủ HTX kiểm tra kết nối Zalo, rồi bấm “Gửi lại”."
    : code.startsWith("ZNS_") ? `Hóa đơn chưa gửi được: Zalo không nhận tin cho số điện thoại này (mã lỗi ${code.slice(4)}). Hãy kiểm tra số điện thoại của khách, rồi bấm “Gửi lại”.`
    : code ? "Hóa đơn chưa gửi được: dịch vụ gửi tin Zalo chưa trả lời. Hãy bấm “Gửi lại” sau ít phút."
    : "Hóa đơn chưa gửi được cho khách. Hãy bấm “Gửi lại”; nếu vẫn lỗi, báo Chủ HTX.";
  return { text, canResend: true, ok: false };
}
