import { describe, expect, it } from "vitest";
import type { SalesInvoice } from "@/features/sales/models/SalesInvoice";
import { DELIVERY, invoiceSendNote } from "./invoiceSendText";

const trader = { customer: { id: "c1", name: "Anh Ba", phoneNumber: "0900000000" } } as SalesInvoice;
const walkIn = { customer: null } as unknown as SalesInvoice;
const sent = (deliveryStatusId: number, rest: { message?: string | null; failureCode?: string | null; invoice?: SalesInvoice } = {}) =>
  ({ deliveryStatusId, message: rest.message ?? null, failureCode: rest.failureCode ?? null, invoice: rest.invoice ?? trader });

describe("invoiceSendNote", () => {
  it("báo đã gửi và đang gửi, không cho gửi lại", () => {
    expect(invoiceSendNote(sent(DELIVERY.sent))).toEqual({ text: "Đã gửi hóa đơn cho khách qua Zalo.", canResend: false, ok: true });
    expect(invoiceSendNote(sent(DELIVERY.sending)).canResend).toBe(false);
  });

  it("không có gì để gửi (MSG-SALE-16) thì không cho gửi lại", () => {
    expect(invoiceSendNote(sent(DELIVERY.notSent, { message: "Not sent" }))).toMatchObject({ canResend: false, ok: false, text: expect.stringContaining("chưa có số điện thoại") });
    expect(invoiceSendNote(sent(DELIVERY.notSent, { message: "Not sent", invoice: walkIn })).text).toContain("khách lẻ");
  });

  it("dịch mã lỗi của dịch vụ gửi tin và cho gửi lại", () => {
    expect(invoiceSendNote(sent(DELIVERY.notSent, { failureCode: "NOT_CONFIGURED" })).text).toContain("chưa cài đặt dịch vụ gửi tin Zalo");
    expect(invoiceSendNote(sent(DELIVERY.notSent, { failureCode: "ZNS_AUTH" })).text).toContain("từ chối kết nối");
    expect(invoiceSendNote(sent(DELIVERY.notSent, { failureCode: "ZNS_-124" })).text).toContain("mã lỗi -124");
    expect(invoiceSendNote(sent(DELIVERY.notSent, { failureCode: "HTTP_500" })).text).toContain("chưa trả lời");
    expect(invoiceSendNote(sent(DELIVERY.notSent))).toMatchObject({ canResend: true, ok: false });
  });
});
