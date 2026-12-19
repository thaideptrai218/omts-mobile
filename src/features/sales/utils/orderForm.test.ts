import type { OrderDraft } from "@/features/sales/models/SalesOrder";
import type { OrderProduct } from "@/features/sales/models/SalesProduct";
import { describe, expect, it } from "vitest";

import { ApiError } from "@/services/errors";
import {
  buildOrderBody, defaultUnit, lineAmount, lineVat, listPriceOf, newOrderDraft, newOrderLine, NO_DECISIONS, orderDiscount, orderPrice, orderQuantity, orderQuestion,
  orderTotals, validateOrder, withAnswer, withEstimatedCage, withProduct,
} from "@/features/sales/utils/orderForm";

const kg = { unitId: "u-kg", name: "kg", factor: 1, isBase: true, salePrice: 50_000 };
const cage = { unitId: "u-long", name: "Lồng", factor: 40, isBase: false, salePrice: null };
const oyster: OrderProduct = { id: "p1", code: "HAU-01", name: "Hàu sữa", unitPrice: 50_000, statusId: 101, units: [kg, cage], salesVatPercent: 8, salesVatRateName: "8%" };
const plain: OrderProduct = { id: "p2", code: "HAU-02", name: "Hàu thịt", unitPrice: 30_000, statusId: 101, units: [{ ...kg, salePrice: 30_000 }], salesVatPercent: null };
const products = [oyster, plain];

const draft = (patch: Partial<OrderDraft> = {}): OrderDraft => ({ ...newOrderDraft("key-1"), customer: { id: "c1", code: "KH01", name: "Anh Tư", phone: null }, ...patch });
const line = (product: OrderProduct, quantity: string, unitPrice?: string) => {
  const filled = withProduct(newOrderLine(), product);
  return { ...filled, quantity, unitPrice: unitPrice ?? filled.unitPrice };
};

describe("numbers typed on the order form", () => {
  it("reads a quantity above 0 with at most 3 decimals, a comma being the decimal mark", () => {
    expect(orderQuantity("2,5")).toBe(2.5);
    expect(orderQuantity("1,2345")).toBeNull();
    expect(orderQuantity("0")).toBeNull();
    expect(orderQuantity("")).toBeNull();
  });

  it("reads prices and the discount as whole dong, an empty discount being 0", () => {
    expect(orderPrice("35.000")).toBe(35_000);
    expect(orderPrice("35000,5")).toBeNull();
    expect(orderPrice("0")).toBeNull();
    expect(orderDiscount("")).toBe(0);
    expect(orderDiscount("10.000")).toBe(10_000);
    expect(orderDiscount("-1")).toBeNull();
  });

  it("rounds a line amount and its VAT half up to the dong like the backend", () => {
    expect(lineAmount(1.235, 1_000)).toBe(1_235);
    expect(lineAmount(0.333, 10)).toBe(3);
    expect(lineVat(1_250, 8)).toBe(100);
    expect(lineVat(1_256, 8)).toBe(100);
    expect(lineVat(1_257, 8)).toBe(101);
    expect(lineVat(1_000, null)).toBe(0);
  });
});

describe("units and prices", () => {
  it("starts a line in cages when the product is sold in cages, else in kg", () => {
    expect(defaultUnit(oyster)?.unitId).toBe("u-long");
    expect(defaultUnit(plain)?.unitId).toBe("u-kg");
  });

  it("prices a unit with its own price, else the kg price times its kg", () => {
    expect(listPriceOf(kg, oyster)).toBe(50_000);
    expect(listPriceOf(cage, oyster)).toBe(2_000_000);
    expect(withProduct(newOrderLine(), oyster, kg)).toMatchObject({ productId: "p1", unitId: "u-kg", unitPrice: "50.000" });
  });

  it("adds the VAT of each product to the goods and takes the discount off", () => {
    const lines = [line(oyster, "2"), line(plain, "10")];
    expect(orderTotals(lines, products, 100_000)).toEqual({ subtotal: 4_300_000, vatTotal: 320_000, discount: 100_000, total: 4_520_000 });
  });
});

describe("a product with no Lồng unit", () => {
  const caged = withEstimatedCage(plain, 12.5);

  it("is still ordered in cages, at its price per kg", () => {
    const filled = withProduct(newOrderLine(), caged);
    expect(defaultUnit(caged)).toMatchObject({ name: "Lồng", factor: 12.5, estimatedCage: true });
    expect(filled.unitPrice).toBe("30.000");
    expect(orderTotals([{ ...filled, quantity: "20" }], [caged], 0).subtotal).toBe(7_500_000);
  });

  it("is sent as the kg of its cages", () => {
    const body = buildOrderBody(draft({ lines: [{ ...withProduct(newOrderLine(), caged), quantity: "20" }] }), [caged], NO_DECISIONS);
    expect(body.lines[0]).toMatchObject({ unitId: "u-kg", quantity: 250, unitPrice: 30_000 });
  });

  it("stays in kg when the kg of a cage is not known, and a product with a Lồng unit keeps its own", () => {
    expect(withEstimatedCage(plain, null)).toBe(plain);
    expect(withEstimatedCage(oyster, 12.5)).toBe(oyster);
  });
});

describe("checking the form before it is sent", () => {
  const now = "2026-12-04T09:30";

  it("needs a customer profile or the walk-in choice", () => {
    expect(validateOrder(draft({ customer: null, lines: [line(oyster, "1")] }), products, now)).toMatch(/Khách lẻ/);
    expect(validateOrder(draft({ walkIn: true, customer: null, lines: [line(oyster, "1")] }), products, now)).toBe("");
  });

  it("names the first line that is not complete, by its place on the screen", () => {
    expect(validateOrder(draft(), products, now)).toBe("Dòng 1: chọn sản phẩm.");
    expect(validateOrder(draft({ lines: [line(oyster, "1"), line(plain, "")] }), products, now)).toMatch(/^Dòng 2: nhập số lượng/);
    expect(validateOrder(draft({ lines: [line(oyster, "1", "")] }), products, now)).toMatch(/^Dòng 1: nhập đơn giá/);
  });

  it("keeps the discount within the goods and the pickup out of the past", () => {
    expect(validateOrder(draft({ lines: [line(plain, "1")], discount: "30.001" }), products, now)).toMatch(/Giảm giá không được lớn hơn/);
    expect(validateOrder(draft({ lines: [line(plain, "1")], pickupAt: "2026-12-04T09:00" }), products, now)).toMatch(/quá khứ/);
    expect(validateOrder(draft({ lines: [line(plain, "1")], pickupAt: "2026-12-04T10:00" }), products, now)).toBe("");
  });
});

describe("the body sent to the server", () => {
  it("sends a walk-in buyer with no profile, the pickup at +07:00 and the answers of the Owner", () => {
    const body = buildOrderBody(draft({ walkIn: true, lines: [line(oyster, "2,5", "1.900.000"), line(plain, "3")], pickupAt: "2026-12-05T07:30", note: "  giao sớm ", discount: "" }), products,
      { lines: [0], discount: false });
    expect(body).toMatchObject({ code: null, customerId: null, walkInCustomer: true, source: "Phone", pickupAt: "2026-12-05T07:30:00+07:00", note: "giao sớm", discount: 0, deduplicationKey: "key-1" });
    expect(body.lines).toEqual([
      { productId: "p1", unitId: "u-long", quantity: 2.5, unitPrice: 1_900_000, priceDecidedByOwner: true, note: null },
      { productId: "p2", unitId: "u-kg", quantity: 3, unitPrice: 30_000, priceDecidedByOwner: false, note: null },
    ]);
  });

  it("sends the customer chosen and, for a new order, the phone source whoever makes it", () => {
    const body = buildOrderBody(draft({ lines: [line(plain, "1")] }), products, NO_DECISIONS);
    expect(body).toMatchObject({ customerId: "c1", walkInCustomer: false, source: "Phone", pickupAt: null, note: null });
  });

  it("sends the stored source of an order that is edited", () => {
    const body = buildOrderBody({ ...draft({ lines: [line(plain, "1")] }), source: "Web" }, products, NO_DECISIONS);
    expect(body).toMatchObject({ source: "Web" });
  });
});

describe("questions of the server", () => {
  const conflict = (details: Record<string, unknown>) => new ApiError(409, "MSG-SALE-10", "Has the Cooperative Owner decided this price?", details);

  it("asks about a price in Vietnamese and records the answer for that line", () => {
    const question = orderQuestion(conflict({ confirmationField: "lines[1].priceDecidedByOwner", lineNumber: 2, parameters: { product_name: "Hàu sữa", unit_name: "Lồng", list_price: 2_000_000, unit_price: 1_900_000 } }));
    expect(question?.text).toBe("Dòng 2 (Hàu sữa): giá niêm yết 2.000.000 đ/Lồng, đơn nhập 1.900.000 đ/Lồng. Chủ HTX đã đồng ý mức giá này chưa?");
    expect(withAnswer(NO_DECISIONS, question!.field)).toEqual({ lines: [1], discount: false });
  });

  it("asks about the discount, and is not a question for any other error", () => {
    const question = orderQuestion(conflict({ confirmationField: "discountDecidedByOwner", parameters: { discount_amount: 50_000 } }));
    expect(question?.text).toMatch(/^Giảm 50.000 đ cho đơn này/);
    expect(withAnswer({ lines: [1], discount: false }, question!.field)).toEqual({ lines: [1], discount: true });
    expect(orderQuestion(new ApiError(409, "MSG-ORDER-02", "x", {}))).toBeNull();
    expect(orderQuestion(new Error("x"))).toBeNull();
  });
});
