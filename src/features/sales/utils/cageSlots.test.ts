import type { LotWeighingSheetResponse } from "@/features/sales/models/LotWeighing";
import { describe, expect, it } from "vitest";

import { lastWeighed, nextSlot, pairByNumber, withCageSlots } from "@/features/sales/utils/cageSlots";

const cage = (number: number, kg: number) => ({ id: `c${number}`, number, kg });

describe("pairByNumber", () => {
  it("pairs by cage number, not by order of weighing", () => {
    // HTX cân lồng 1, 2, 3; thương lái cân lồng 3 trước rồi lồng 1: mỗi lồng vẫn đứng cạnh lồng cùng số.
    const pairs = pairByNumber([cage(1, 50), cage(2, 40), cage(3, 45)], [cage(3, 45), cage(1, 50)], 3);
    expect(pairs.map((p) => [p.number, p.cooperative?.kg, p.trader?.kg])).toEqual([[1, 50, 50], [2, 40, undefined], [3, 45, 45]]);
  });

  it("flags only the row of a cage one side has not weighed or that differs", () => {
    const pairs = pairByNumber([cage(1, 50), cage(2, 40), cage(3, 45)], [cage(1, 50), cage(3, 44)], 3);
    expect(pairs[0].note).toBe("");
    expect(pairs[1].note).toBe("Thương lái chưa cân lồng này");
    expect(pairs[2].note).toBe("lệch 1 kg");
  });

  it("does not flag a slot nobody has weighed yet", () => {
    const pairs = pairByNumber([cage(1, 50)], [cage(1, 50)], 3);
    expect(pairs.map((p) => p.note)).toEqual(["", "", ""]);
  });

  it("flags a cage only the trader weighed", () => {
    expect(pairByNumber([], [cage(2, 40)], 2)[1].note).toBe("HTX chưa cân lồng này");
  });

  it("keeps cages above cageSlots and gaps of old lots", () => {
    const pairs = pairByNumber([cage(1, 50), cage(5, 40)], [cage(7, 30)], 3);
    expect(pairs.map((p) => p.number)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(pairs[4].cooperative?.kg).toBe(40);
    expect(pairs[6].trader?.kg).toBe(30);
  });

  it("compares kg in grams so decimals do not drift", () => {
    expect(pairByNumber([cage(1, 0.3)], [cage(1, 0.1 + 0.2)], 1)[0].note).toBe("");
  });
});

describe("nextSlot", () => {
  it("takes the lowest free slot, including a gap left by a removed cage", () => {
    expect(nextSlot(5, [1, 2, 4])).toBe(3);
    expect(nextSlot(5, [])).toBe(1);
  });

  it("is null once every slot is taken", () => {
    expect(nextSlot(2, [2, 1])).toBeNull();
    expect(nextSlot(0, [])).toBeNull();
  });

  it("ignores numbers above cageSlots", () => {
    expect(nextSlot(2, [3, 4])).toBe(1);
  });
});

describe("withCageSlots", () => {
  const sheet = (patch: Partial<LotWeighingSheetResponse>) =>
    ({ harvestedCages: 18, cages: [], traderCages: [], ...patch }) as unknown as LotWeighingSheetResponse;

  it("keeps the server value", () => {
    expect(withCageSlots(sheet({ cageSlots: 20 })).cageSlots).toBe(20);
  });

  it("falls back to the cages counted at harvest, rounded up", () => {
    expect(withCageSlots(sheet({ harvestedCages: 12.5 })).cageSlots).toBe(13);
  });

  it("falls back to at least the highest cage number already on the sheet", () => {
    expect(withCageSlots(sheet({ harvestedCages: 0, cages: [{ number: 4 }] as never })).cageSlots).toBe(4);
  });
});

describe("lastWeighed", () => {
  it("returns the 3 most recently weighed cages, newest first", () => {
    const cages = [1, 2, 3, 4].map((n) => ({ number: n, weighedAt: `2026-11-30T10:0${n}:00Z` }));
    expect(lastWeighed(cages).map((c) => c.number)).toEqual([4, 3, 2]);
  });
});
