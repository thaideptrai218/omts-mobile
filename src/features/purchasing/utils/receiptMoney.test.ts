import { describe, expect, it } from "vitest";

import { receiptFigures, receiptLineAmount, receiptLineVats } from "@/features/purchasing/utils/receiptMoney";

describe("receiptLineAmount", () => {
  it("rounds half up to the dong", () => {
    expect(receiptLineAmount(12.5, 45501, 0)).toBe(568763);
  });

  it("takes the discount off each unit", () => {
    expect(receiptLineAmount(3, 10000, 500)).toBe(28500);
  });

  it("is 0 while the line has no quantity or no price", () => {
    expect(receiptLineAmount(null, 10000, 0)).toBe(0);
    expect(receiptLineAmount(2, null, 0)).toBe(0);
  });
});

describe("receiptLineVats", () => {
  it("taxes the line amount at its rate", () => {
    expect(receiptLineVats([{ amount: 100000, percent: 10 }], 0)).toEqual([10000]);
  });

  it("takes the receipt discount off before the rate", () => {
    expect(receiptLineVats([{ amount: 100000, percent: 10 }], 10000)).toEqual([9000]);
  });

  it("spreads the receipt discount by line amount", () => {
    expect(receiptLineVats([{ amount: 60000, percent: 10 }, { amount: 40000, percent: 8 }], 10000)).toEqual([5400, 2880]);
  });

  it("gives nothing for KCT, 0% or a line without a rate", () => {
    expect(receiptLineVats([{ amount: 100000, percent: null }, { amount: 50000, percent: 0 }], 0)).toEqual([0, 0]);
  });
});

describe("receiptFigures", () => {
  it("adds the VAT to the payable after the discount", () => {
    expect(receiptFigures([{ amount: 100000, percent: 10 }, { amount: 50000, percent: null }], 15000)).toEqual({
      total: 150000,
      vat: 9000,
      payable: 144000,
    });
  });
});
