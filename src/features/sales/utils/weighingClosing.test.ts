import type { TraderWeighingRow, WeighingSheetView } from "@/features/sales/models/LotWeighing";
import { describe, expect, it } from "vitest";

import { isRowClosed, lockClosed, mismatchLines, missingByTrader, needsClosing, rowNeedsClosing } from "@/features/sales/utils/weighingClosing";
import { rowStage, sortTraderRows } from "@/features/sales/utils/weighingDisputes";

const cages = (...numbers: number[]) => numbers.map((number) => ({ id: `c${number}`, number, productId: null, kg: 40 as number | null, weighedAt: "" }));
const entered = (...numbers: number[]) => numbers.map((number) => ({ id: `t${number}`, number, kg: 40, weighedAt: "" }));

const sheet = (patch: Partial<WeighingSheetView> = {}) =>
  ({ traderName: "Anh Tư", cages: [], traderCages: [], weighedAt: null, mismatchedCages: [], closure: null, stage: "Weighing", canEdit: true, canChangeOrder: true, canMoveCages: true,
    canAgree: true, canDispute: true, needsAgreement: true, ...patch }) as WeighingSheetView;

describe("which sheets are closed", () => {
  it("needs a trader, and a server that sends the new fields", () => {
    expect(needsClosing(sheet())).toBe(true);
    expect(needsClosing(sheet({ traderName: null }))).toBe(false);
    expect(needsClosing(sheet({ mismatchedCages: undefined }))).toBe(false);
  });

  it("locks both sides of a closed sheet whatever the flags say, also one closed while it was being disputed", () => {
    const closed = lockClosed(sheet({ closure: { closedAt: "2026-12-03T10:00:00+07:00", onBehalfReason: "hết pin" }, stage: "AwaitingCooperative" }));
    expect(closed).toMatchObject({ canEdit: false, canChangeOrder: false, canMoveCages: false, canAgree: false, canDispute: false, needsAgreement: false, stage: "Agreed" });
    const open = sheet();
    expect(lockClosed(open)).toBe(open);
    const old = sheet({ closure: undefined });
    expect(lockClosed(old)).toBe(old);
  });

  it("reads the flag of a list row, or its closing", () => {
    expect(isRowClosed({ closed: true })).toBe(true);
    expect(isRowClosed({ closure: { closedAt: "2026-12-03T10:00:00+07:00" } })).toBe(true);
    expect(isRowClosed({ closed: false, closure: null })).toBe(false);
    expect(isRowClosed({})).toBe(false);
    expect(rowNeedsClosing({})).toBe(false);
    expect(rowNeedsClosing({ closed: false })).toBe(true);
    expect(rowNeedsClosing({ closure: null })).toBe(true);
  });

  it("does not put a closed sheet among those waiting for the trader", () => {
    const row = (sheetId: string, patch: Partial<TraderWeighingRow>) => ({ sheetId, stage: "AwaitingTrader", agreed: false, weighedAt: "x", ...patch }) as TraderWeighingRow;
    expect(rowStage(row("a", { closed: true }))).toBe("Agreed");
    expect(sortTraderRows([row("a", { closed: true }), row("b", { closed: false })]).map((r) => r.sheetId)).toEqual(["b", "a"]);
  });
});

describe("what keeps the two sides apart", () => {
  it("names the cages the trader has not entered, which keep the cooperative's kg hidden", () => {
    expect(missingByTrader({ cages: cages(5, 1, 3), traderCages: entered(1, 9) })).toEqual([3, 5]);
    expect(missingByTrader({ cages: cages(1), traderCages: entered(1, 2) })).toEqual([]);
  });

  it("tells another kg at once, and a cage one side left out only after the cooperative completed the sheet", () => {
    const apart = { cages: cages(1, 2, 3), traderCages: entered(1, 2, 4), mismatchedCages: [4, 2, 3] };
    expect(mismatchLines(sheet(apart), "cooperative")).toEqual(["Lệch kg 1 lồng (2)"]);
    expect(mismatchLines(sheet({ ...apart, weighedAt: "2026-12-03T09:00:00+07:00" }), "cooperative")).toEqual([
      "Lệch kg 1 lồng (2)", "Anh Tư chưa cân 1 lồng (3) HTX đã cân", "HTX chưa cân 1 lồng (4) Anh Tư đã cân",
    ]);
    expect(mismatchLines(sheet({ ...apart, weighedAt: "2026-12-03T09:00:00+07:00" }), "trader")).toEqual([
      "Lệch kg 1 lồng (2)", "Bạn chưa cân 1 lồng (3) HTX đã cân", "HTX chưa cân 1 lồng (4) bạn đã cân",
    ]);
  });

  it("says nothing when all match, or when the server does not compare", () => {
    expect(mismatchLines(sheet({ weighedAt: "x" }), "trader")).toEqual([]);
    expect(mismatchLines(sheet({ weighedAt: "x", mismatchedCages: undefined, cages: cages(1) }), "trader")).toEqual([]);
  });
});
