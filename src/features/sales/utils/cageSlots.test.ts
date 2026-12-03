import type { PendingCage } from "@/features/sales/models/LotWeighing";
import { describe, expect, it } from "vitest";

import { blankNumbers, cageKg, cagesText, gridRows, kgGap, kgInput, MAX_CAGES, nextNumber, sameKg, unweighedByCooperative } from "@/features/sales/utils/cageSlots";

const cage = (number: number, kg: number | null) => ({ id: `c${number}`, number, productId: null, kg, weighedAt: "2026-12-03T08:00:00+07:00" });
const mine = (number: number, kg: number) => ({ id: `t${number}`, number, kg, weighedAt: "2026-12-03T08:00:00+07:00" });
const write = (number: number, kg: number, kind: PendingCage["kind"] = "add"): PendingCage => ({
  operationId: `op-${number}`, lotId: "lot-1", sheetId: "sheet-1", kind, cageId: kind === "add" ? null : `c${number}`, number, kg, status: "saving", error: "", uncertain: false,
});

type GridInput = Parameters<typeof gridRows>[0];

const rows = (patch: Partial<GridInput["sheet"]>, rest: Partial<Omit<GridInput, "sheet">> = {}) =>
  gridRows({
    sheet: { cages: [], traderCages: [], traderName: "Anh Tư", stage: "Weighing", ...patch },
    side: "cooperative", slots: 3, pending: [], opened: [], marks: new Map(), ...rest,
  });

describe("gridRows", () => {
  it("opens the rows of the sheet, and adds the cages of either side, the cages being saved and the rows just added", () => {
    const result = rows({ cages: [cage(5, 40)], traderCages: [mine(7, 30)] }, { pending: [write(9, 20)], opened: [4] });
    expect(result.map((r) => r.number)).toEqual([1, 2, 3, 4, 5, 7, 9]);
    expect(result[6]).toMatchObject({ kg: 20, own: null });
  });

  it("pairs by cage number, not by order of weighing", () => {
    const result = rows({ cages: [cage(1, 50), cage(2, 40), cage(3, 45)], traderCages: [mine(3, 45), mine(1, 50)] });
    expect(result.map((r) => [r.number, r.kg, r.other?.kg])).toEqual([[1, 50, 50], [2, 40, undefined], [3, 45, 45]]);
  });

  it("always flags a difference of kg, but a cage one side left out only once the weighing is sent", () => {
    const sides = { cages: [cage(1, 50), cage(2, 40), cage(3, 45)], traderCages: [mine(1, 50), mine(3, 44)] };
    expect(rows({ ...sides, stage: "Weighing" }).map((r) => r.note)).toEqual(["", "", "lệch 1 kg"]);
    expect(rows({ ...sides, stage: "AwaitingTrader" }).map((r) => r.note)).toEqual(["", "Thương lái chưa cân lồng này", "lệch 1 kg"]);
    expect(rows({ ...sides, stage: "AwaitingTrader" }, { side: "trader" }).map((r) => r.note)).toEqual(["", "Bạn chưa cân lồng này", "lệch 1 kg"]);
  });

  it("hides the trader column of a sheet without a trader", () => {
    const result = rows({ cages: [cage(1, 50)], traderCages: [mine(1, 44)], traderName: null, stage: null });
    expect(result[0]).toMatchObject({ other: null, note: "" });
  });

  it("does not compare with a number that is hidden", () => {
    const result = rows({ cages: [cage(1, null)], traderCages: [mine(1, 44)], stage: "AwaitingTrader" }, { side: "trader" });
    expect(result[0]).toMatchObject({ kg: 44, note: "" });
    expect(result[0].other).toMatchObject({ kg: null });
  });

  it("marks the cages the server found not matching, except one whose corrected kg is being saved", () => {
    const sides = { cages: [cage(1, 50), cage(2, 40), cage(3, 45)], traderCages: [mine(1, 50), mine(2, 41), mine(3, 44)], mismatchedCages: [2, 3] };
    expect(rows(sides).map((r) => r.mismatched)).toEqual([false, true, true]);
    expect(rows(sides, { pending: [write(3, 44, "update")] }).map((r) => r.mismatched)).toEqual([false, true, false]);
    // Đang cân dở: một bên cân trước là bình thường, chưa tô đỏ.
    expect(rows({ cages: [cage(1, 50), cage(2, 40)], traderCages: [mine(1, 50)], mismatchedCages: [2] }).map((r) => r.mismatched)).toEqual([false, false, false]);
    expect(rows({ cages: [cage(1, 50), cage(2, 40)], traderCages: [mine(1, 50)], mismatchedCages: [2], stage: "AwaitingTrader" })[1].mismatched).toBe(true);
    // Server bản cũ không gửi danh sách: chỉ có dòng chữ lệch như trước.
    expect(rows({ ...sides, mismatchedCages: undefined }).map((r) => r.mismatched)).toEqual([false, false, false]);
  });

  it("shows only saved kg on a locked sheet, keeping the write that failed", () => {
    const [row] = rows({ cages: [cage(1, 50)], traderCages: [mine(1, 50)] }, { pending: [{ ...write(1, 46, "update"), status: "failed" }], locked: true, slots: 1 });
    expect(row).toMatchObject({ kg: 50, note: "" });
    expect(row.write?.kg).toBe(46);
  });

  it("puts the reported cages on top", () => {
    const result = rows({ cages: [cage(1, 50), cage(3, 45)] }, { marks: new Map([[3, "Thương lái: 44 kg"]]) });
    expect(result.map((r) => r.number)).toEqual([3, 1, 2]);
    expect(result[0].mark).toBe("Thương lái: 44 kg");
  });
});

describe("the empty rows of a sheet", () => {
  it("names the rows the cooperative has not weighed", () => {
    expect(blankNumbers([cage(1, 50), cage(3, 45), cage(9, 40)], 4)).toEqual([2, 4]);
    expect(cagesText([2, 4])).toBe("2 lồng (2, 4)");
    expect(cagesText([])).toBe("");
    expect(cagesText(Array.from({ length: 12 }, (_, i) => i + 1))).toBe("12 lồng (1, 2, 3, 4, 5, 6, 7, 8, 9, 10…)");
  });

  it("names the cages only the trader weighed", () => {
    expect(unweighedByCooperative({ cages: [cage(1, 50)], traderCages: [mine(7, 40), mine(1, 50), mine(3, 45)] })).toEqual([3, 7]);
  });
});

describe("nextNumber", () => {
  it("takes the lowest number no row shows", () => {
    expect(nextNumber([1, 2, 3])).toBe(4);
    expect(nextNumber([1, 3])).toBe(2);
    expect(nextNumber([])).toBe(1);
  });

  it("is null once the sheet holds every number the server takes", () => {
    expect(nextNumber(Array.from({ length: MAX_CAGES }, (_, i) => i + 1))).toBeNull();
  });
});

describe("kg", () => {
  it("compares in grams so decimals do not drift, and never with a hidden number", () => {
    expect(sameKg(0.3, 0.1 + 0.2)).toBe(true);
    expect(kgGap(0.3, 0.1 + 0.2)).toBe("");
    expect(kgGap(48.5, 47)).toBe("lệch 1,5 kg");
    expect(kgGap(null, 47)).toBe("");
    expect(sameKg(null, null)).toBe(true);
    expect(sameKg(null, 47)).toBe(false);
  });

  it("reads a dot as the decimal sign", () => {
    expect(kgInput("48.125kg")).toBe("48,125");
    expect(cageKg("48,125")).toBe(48.125);
    expect(cageKg("48,1255")).toBeNull();
    expect(cageKg("0")).toBeNull();
  });
});
