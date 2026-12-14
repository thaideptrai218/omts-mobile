import type { InvoiceForm, InvoiceLineDraft, InvoiceProposal, InvoiceProposalLine, LotForSale, OrderSheet } from "@/features/sales/models/InvoiceEditor";
import { describe, expect, it } from "vitest";

import {
  createInvoiceBody, discountShare, dropLot, groupLines, invoiceProblem, invoiceTotals, kgLeftForLine, NO_ANSWERS, savedTakes, startLines, takeLot, takeSheet, updateInvoiceBody, withQuantity,
} from "@/features/sales/utils/invoiceEditor";
import { answerInvoice, cancelInvoiceQuestion, invoiceQuestion } from "@/features/sales/utils/invoiceQuestions";
import { ApiError } from "@/services/errors";

let n = 0;
const key = () => `k${++n}`;
const lot = (id: string, remainingKg: number, patch: Partial<LotForSale> = {}): LotForSale => ({ id, lotCode: `LO-${id}`, raftCode: "B1", zoneName: "Vùng 1", harvestDate: "2026-12-10", remainingKg, ...patch });
const wanted = (patch: Partial<InvoiceProposalLine> = {}): InvoiceProposalLine => ({
  salesOrderLineId: "ol1", productId: "p1", productName: "Hàu sữa", unitId: "u-kg", unitName: "kg", factor: 1, orderedQuantity: 100, deliveredQuantity: 0, quantity: 100, unitPrice: 50_000,
  suggestedLotId: "a", suggestedLotCode: "LO-a", ...patch,
});
const proposal = (lines: InvoiceProposalLine[], patch: Partial<InvoiceProposal> = {}): InvoiceProposal => ({
  order: { id: "o1", code: "DH01", statusId: 4401 }, customer: null, walkInCustomer: false, lines, subtotal: 5_000_000, orderDiscount: 0, discountShare: 0, ...patch,
});
const sheet = (patch: Partial<OrderSheet> = {}): OrderSheet => ({
  sheetId: "s1", sheetCode: "PC01", lotId: "a", lotCode: "LO-a", cageCount: 5, weighedKg: 62.5, products: [{ productId: "p1", kg: 62.5 }], canInvoice: true, ...patch,
});
const start = (lots: LotForSale[], sheets: OrderSheet[] = [], lines = [wanted()]) => startLines(proposal(lines), lots, sheets, key);
const form = (lines: InvoiceLineDraft[], patch: Partial<InvoiceForm> = {}): InvoiceForm => ({ lines, note: "", discount: "", otherCharges: "", cash: "", payMode: "cash", walkIn: false, ...patch });
const problem = (f: InvoiceForm, lots: LotForSale[]) => invoiceProblem(f, invoiceTotals(f, 0), lots, new Map(), false);

describe("the lines a new invoice starts with", () => {
  it("takes what the order still needs from the suggested lot", () => {
    expect(start([lot("a", 120)])).toMatchObject([{ lotId: "a", kg: "100", unitPrice: "50.000", ordered: 100 }]);
  });

  it("giữ lô gợi ý của bản lập hóa đơn khi danh sách lô bị ẩn theo quyền (SALE-05)", () => {
    expect(startLines(proposal([wanted()]), null, [], key)).toMatchObject([{ lotId: "a", kg: "100" }]);
  });

  it("never takes more than the lot has left, the rest waiting for another lot", () => {
    expect(start([lot("a", 80)])).toMatchObject([{ lotId: "a", kg: "80" }]);
    expect(start([lot("a", 80, { freeKg: 30 })])).toMatchObject([{ lotId: "a", kg: "30" }]);
    expect(start([lot("b", 80)])[0].lotId).toBe("");
  });

  it("takes a ready weighing sheet with the kg of the sheet instead of the suggested lot", () => {
    const lines = start([lot("a", 120)], [sheet(), sheet({ sheetId: "s2", sheetCode: "PC02", canInvoice: false })]);
    expect(lines).toMatchObject([{ lotId: "a", sheetId: "s1", kg: "62,5" }]);
  });
});

describe("taking lots", () => {
  it("fills a second lot with what is still missing and shares the stock of one lot between lines", () => {
    const lots = [lot("a", 80), lot("b", 500)];
    const lines = takeLot(start(lots), "order:ol1", lots[1], key(), new Map(), lots);
    expect(lines.map((l) => [l.lotId, l.kg])).toEqual([["a", "80"], ["b", "20"]]);
    expect(kgLeftForLine(lines[1], lines, lots, new Map())).toBe(500);
    expect(groupLines(lines)).toHaveLength(1);
  });

  it("gives back the kg an edited invoice already took", () => {
    const line = { ...start([lot("a", 120)])[0], lineId: "l1" };
    expect(kgLeftForLine(line, [line], [lot("a", 0)], savedTakes([line]))).toBe(100);
  });

  it("keeps an empty line when the only lot of an order line is dropped", () => {
    const lines = start([lot("a", 120)]);
    expect(dropLot(lines, lines[0].key)).toMatchObject([{ lotId: "", kg: "", orderLineId: "ol1" }]);
  });

  it("does not take the same sheet twice", () => {
    const lines = start([], [sheet()]);
    expect(takeSheet(lines, "order:ol1", sheet(), key())).toHaveLength(1);
  });
});

describe("a line counted in cages", () => {
  const cage = () => start([lot("a", 1000)], [], [wanted({ unitId: "u-long", unitName: "Lồng", factor: 12.5, quantity: 4, orderedQuantity: 4, unitPrice: 600_000 })])[0];

  it("estimates the kg until it is typed from the scale", () => {
    expect(cage().kg).toBe("50");
    expect(withQuantity(cage(), "2").kg).toBe("25");
    expect(withQuantity({ ...cage(), kg: "48,2" }, "2").kg).toBe("48,2");
  });

  it("sends both the quantity and the kg, while a kg line sends only the kg", () => {
    const body = createInvoiceBody("o1", form([cage()]), invoiceTotals(form([cage()]), 0), NO_ANSWERS, "d1");
    expect(body.lines[0]).toMatchObject({ quantity: 4, kg: 50, unitId: "u-long", unitPrice: 600_000 });
    expect(createInvoiceBody("o1", form(start([lot("a", 120)])), invoiceTotals(form(start([lot("a", 120)])), 0), NO_ANSWERS, "d1").lines[0]).not.toHaveProperty("quantity");
  });
});

describe("the money of an invoice", () => {
  const lines = () => start([lot("a", 120)]).map((l) => ({ ...l, vatPercent: 8 }));

  it("adds VAT and charges, takes off the discount and the advance, and counts an empty cash field as paid in full", () => {
    const totals = invoiceTotals(form(lines(), { discount: "100.000", otherCharges: "50.000" }), 1_000_000);
    expect(totals).toMatchObject({ subtotal: 5_000_000, vatTotal: 400_000, total: 5_350_000, advance: 1_000_000, due: 4_350_000, cash: 4_350_000, rest: 0, extra: 0 });
  });

  it("leaves the rest as debt only when the customer pays later", () => {
    const lots = [lot("a", 120)];
    const later = form(lines(), { payMode: "later", cash: "1.000.000" });
    expect(invoiceTotals(later, 0).rest).toBe(4_400_000);
    expect(problem(later, lots)).toBe("");
    expect(problem(form(lines(), { cash: "1.000.000" }), lots)).toContain("chưa đưa đủ");
    expect(problem(form(lines(), { cash: "1.000.000", walkIn: true }), lots)).toContain("Khách lẻ");
  });

  it("scales the discount of the order with the goods of the invoice", () => {
    const p = { orderDiscount: 200_000, discountShare: 200_000, subtotal: 5_000_000 };
    expect(discountShare(p, 5_000_000)).toBe(200_000);
    expect(discountShare(p, 2_500_000)).toBe(100_000);
    expect(discountShare(p, 9_000_000)).toBe(200_000);
  });
});

describe("checks before saving", () => {
  it("refuses an empty invoice, a line without a lot and more kg than the lot has", () => {
    const lines = start([lot("a", 120)]);
    expect(problem(form([]), [])).toContain("ít nhất một hàng");
    expect(problem(form(start([])), [])).toContain("chọn lô");
    expect(problem(form([{ ...lines[0], kg: "130", quantity: "130" }]), [lot("a", 120)])).toContain("chỉ còn 120 kg");
    expect(problem(form(lines), [lot("a", 120)])).toBe("");
  });

  it("does not ask for money when an invoice is changed, and keeps a cleared note and discount in the body", () => {
    const f = form(start([lot("a", 120)]));
    expect(invoiceProblem(f, invoiceTotals(f, 0), [lot("a", 120)], new Map(), true)).toBe("");
    expect(updateInvoiceBody({ rowVersion: "v1", code: "HD01" }, f, invoiceTotals(f, 0), NO_ANSWERS)).toMatchObject({ rowVersion: "v1", code: "HD01", note: "", discount: 0, otherCharges: 0 });
  });
});

describe("the questions of the API", () => {
  const conflict = (details: Record<string, unknown>) => new ApiError(409, "MSG-SALE-10", "", details);

  it("asks about a price and sends the answer for that line only", () => {
    expect(invoiceQuestion(conflict({ confirmationField: "lines[0].priceDecidedByOwner", lineNumber: 1 }))?.title).toContain("Đơn giá");
    const answers = answerInvoice(NO_ANSWERS, "lines[0].priceDecidedByOwner", true);
    const line = { ...start([lot("a", 120)])[0], unitPrice: "45.000" };
    expect(createInvoiceBody("o1", form([line]), invoiceTotals(form([line]), 0), NO_ANSWERS, "d").lines[0].priceDecidedByOwner).toBe(false);
    expect(createInvoiceBody("o1", form([line]), invoiceTotals(form([line]), 0), answers, "d").lines[0].priceDecidedByOwner).toBe(true);
  });

  it("takes no as an answer for the extra cash", () => {
    expect(invoiceQuestion(conflict({ confirmationField: "payment.subtractExtraFromDebt", excessAmount: 1000 }))?.no).toBe("Trả lại hết tiền dư");
    expect(answerInvoice(NO_ANSWERS, "payment.subtractExtraFromDebt", false).subtract).toBe(false);
  });

  it("ignores other errors", () => {
    expect(invoiceQuestion(new ApiError(400, "MSG01", "", {}))).toBeNull();
    expect(cancelInvoiceQuestion(conflict({ confirmationField: "cashGivenBack" }))).toBeNull();
    expect(cancelInvoiceQuestion(conflict({ confirmationField: "cashGivenBack", paymentId: "x", amount: 500 }))?.paymentId).toBe("x");
  });
});
