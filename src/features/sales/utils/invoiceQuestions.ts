import type { InvoiceAnswers, InvoiceCancelQuestion, InvoiceQuestion } from "@/features/sales/models/InvoiceEditor";
import { ApiError } from "@/services/errors";
import { date, money } from "@/utils/format";

/** Câu hỏi của máy chủ khi lập, sửa hoặc hủy hóa đơn (409 có `confirmationField`), viết lại bằng tiếng Việt từ tên trường và các con số máy chủ gửi kèm. */

const LINE_FIELD = /^lines\[(\d{1,3})\]\.priceDecidedByOwner$/;
const OWNER_AGREED = "Chủ HTX đã đồng ý";

function conflictField(error: unknown): string {
  if (!(error instanceof ApiError) || error.status !== 409) return "";
  return typeof error.details.confirmationField === "string" ? error.details.confirmationField : "";
}

/** Câu hỏi khi lập hoặc sửa hóa đơn; lỗi khác thì null. */
export function invoiceQuestion(error: unknown): InvoiceQuestion | null {
  const field = conflictField(error);
  if (!field || !(error instanceof ApiError)) return null;
  const amount = (key: string) => money(typeof error.details[key] === "number" ? (error.details[key] as number) : 0);
  if (LINE_FIELD.test(field)) {
    const n = typeof error.details.lineNumber === "number" ? `Dòng ${error.details.lineNumber}` : "Một dòng";
    return { field, title: "Đơn giá khác giá đã định", yes: OWNER_AGREED, no: null, text: `${n} có đơn giá khác giá của đơn đặt hàng (hoặc giá niêm yết với hàng thêm ngoài đơn). Chủ HTX đã đồng ý mức giá này chưa?` };
  }
  switch (field) {
    case "discountDecidedByOwner":
      return { field, title: "Giảm giá cần Chủ HTX đồng ý", yes: OWNER_AGREED, no: null, text: "Khoản giảm giá của hóa đơn cần Chủ HTX đồng ý. Chủ HTX đã đồng ý chưa?" };
    case "payment.payLaterOwnerAgreed":
      return { field, title: "Ghi nợ phần còn lại", yes: OWNER_AGREED, no: null, text: `Còn ${amount("laterAmount")} sẽ ghi vào công nợ của khách (đang nợ ${amount("debtAmount")}). Chủ HTX đã đồng ý cho nợ chưa?` };
    case "payment.subtractExtraFromDebt":
      return {
        field, title: "Khách đưa dư tiền", yes: "Trừ vào công nợ", no: "Trả lại hết tiền dư",
        text: `Khách đưa dư ${amount("excessAmount")} và đang nợ ${amount("debtAmount")}. Trừ ${amount("subtractAmount")} vào công nợ và trả lại khách ${amount("changeAmount")}?`,
      };
    case "confirmOwedBack":
      return { field, title: "HTX sẽ nợ lại khách", yes: "Vẫn lưu hóa đơn", no: null, text: `Sau khi sửa, khách đã trả nhiều hơn hóa đơn: HTX sẽ nợ khách ${amount("owedBackAmount")}. Kế toán trả lại số tiền này hoặc trừ vào hóa đơn sau.` };
    default: return null;
  }
}

/** Ghi câu trả lời vào yêu cầu gửi lại. */
export function answerInvoice(answers: InvoiceAnswers, field: string, yes: boolean): InvoiceAnswers {
  const line = LINE_FIELD.exec(field);
  if (line) return { ...answers, priceLines: [...answers.priceLines, Number(line[1])] };
  switch (field) {
    case "discountDecidedByOwner": return { ...answers, discount: true };
    case "payment.payLaterOwnerAgreed": return { ...answers, payLater: true };
    case "payment.subtractExtraFromDebt": return { ...answers, subtract: yes };
    case "confirmOwedBack": return { ...answers, owedBack: true };
    default: return answers;
  }
}

/** Câu hỏi khi hủy hóa đơn; lỗi khác thì null. */
export function cancelInvoiceQuestion(error: unknown): InvoiceCancelQuestion | null {
  const field = conflictField(error);
  if (!field || !(error instanceof ApiError)) return null;
  const d = error.details;
  const amount = (key: string) => money(typeof d[key] === "number" ? (d[key] as number) : 0);
  if (field === "confirmOwedBack") {
    return { field, paymentId: null, title: "HTX sẽ nợ lại khách", text: `Sau khi hủy hóa đơn, HTX sẽ nợ khách ${amount("owedBackAmount")}. Kế toán trả lại số tiền này hoặc trừ vào hóa đơn sau. Vẫn hủy hóa đơn?` };
  }
  if (field === "customerId") {
    return { field, paymentId: null, title: "Chọn hồ sơ người mua", text: `Hóa đơn bán cho khách lẻ, mà HTX sẽ nợ lại người mua ${amount("owedBackAmount")}. Chọn hồ sơ khách hàng để kế toán trả lại tiền.` };
  }
  if (field === "cashGivenBack" && typeof d.paymentId === "string") {
    const day = typeof d.paymentDate === "string" ? ` thu ngày ${date(d.paymentDate)}` : "";
    return { field, paymentId: d.paymentId, title: "Tiền mặt đang chờ xác nhận", text: `Khoản tiền mặt ${amount("amount")}${day} đang chờ xác nhận. Người thu đã trả lại số tiền này cho khách chưa?` };
  }
  return null;
}
