import type { LotCageDispute, TraderWeighingRow } from "@/features/sales/models/LotWeighing";
import { describe, expect, it } from "vitest";

import {
  answerStateText, answerText, disputeAnswer, highlightedCages, highlightedFirst, keepLabel, openDisputes, reportableNumbers, reportedKgText, rowStage, sortTraderRows, suggestedReports,
  traderClaimText,
} from "@/features/sales/utils/weighingDisputes";

const dispute = (cageNumber: number, patch: Partial<LotCageDispute> = {}): LotCageDispute => ({
  id: `d${cageNumber}`,
  round: 1,
  cageNumber,
  cooperativeKg: 48.5,
  traderKg: 45,
  traderNote: null,
  reportedAt: "2026-12-02T08:00:00+07:00",
  answer: null,
  ...patch,
});

const answered = (cageNumber: number, kind: "Reweighed" | "Kept", kg: number, note: string | null = null) =>
  dispute(cageNumber, { answer: { kind, kg, note, answeredAt: "2026-12-02T09:00:00+07:00" } });

describe("the texts of a reported cage", () => {
  it("shows the trader's kg and note to the cooperative", () => {
    expect(traderClaimText(dispute(3, { traderNote: "Lồng này cân thiếu" }))).toBe("Thương lái: 45 kg · Lồng này cân thiếu");
    expect(traderClaimText(dispute(3))).toBe("Thương lái: 45 kg");
  });

  it("shows the cooperative's answer to the trader: weighed again, or kept with its reason", () => {
    expect(answerText(answered(3, "Reweighed", 46))).toBe("HTX cân lại: 48,5 → 46 kg");
    expect(answerText(answered(5, "Kept", 48.5, "Đã cân lại trước mặt thương lái"))).toBe("HTX giữ 48,5 kg: Đã cân lại trước mặt thương lái");
    expect(answerText(dispute(7))).toBe("");
  });

  it("names a cage the cooperative had not weighed", () => {
    expect(reportedKgText(dispute(3, { cooperativeKg: 0 }))).toBe("chưa cân");
    expect(answerText({ ...answered(3, "Reweighed", 46), cooperativeKg: 0 })).toBe("HTX cân bổ sung: 46 kg");
    expect(answerText({ ...answered(3, "Kept", 0, "không có lồng này"), cooperativeKg: 0 })).toBe("HTX không cân lồng này: không có lồng này");
  });

  it("stays readable while the cooperative's numbers are hidden", () => {
    const hidden = dispute(3, { cooperativeKg: null });
    expect(reportedKgText(hidden)).toBe("đang ẩn số");
    expect(answerText({ ...hidden, answer: { kind: "Kept", kg: null, note: "đúng", answeredAt: "" } })).toBe("HTX giữ số: đúng");
    expect(answerText({ ...hidden, answer: { kind: "Reweighed", kg: null, note: null, answeredAt: "" } })).toBe("HTX đã cân lại");
    expect(answerText({ ...hidden, answer: { kind: "Reweighed", kg: 46, note: null, answeredAt: "" } })).toBe("HTX cân lại: 46 kg");
    expect(disputeAnswer(hidden, null, "")).toBe("open");
  });
});

describe("which cages stand out, and in which order", () => {
  it("marks the cages the trader reported on the cooperative's sheet while it waits for the cooperative", () => {
    const sheet = { stage: "AwaitingCooperative" as const, disputes: [dispute(7), dispute(3, { traderNote: "thiếu" })] };
    const marks = highlightedCages(sheet, "cooperative");
    expect([...marks.keys()].sort()).toEqual([3, 7]);
    expect(marks.get(3)).toBe("Thương lái: 45 kg · thiếu");
    expect(openDisputes(sheet).map((d) => d.cageNumber)).toEqual([7, 3]);
  });

  it("marks nothing on the cooperative's sheet once it has sent the weighing again", () => {
    expect(highlightedCages({ stage: "AwaitingTrader", disputes: [answered(3, "Reweighed", 46)] }, "cooperative").size).toBe(0);
  });

  it("marks the answered cages on the trader's sheet, and the trader's own report while it waits", () => {
    const sent = highlightedCages({ stage: "AwaitingTrader", disputes: [answered(3, "Reweighed", 46), answered(5, "Kept", 48.5, "đúng")] }, "trader");
    expect(sent.get(3)).toBe("HTX cân lại: 48,5 → 46 kg");
    expect(sent.get(5)).toBe("HTX giữ 48,5 kg: đúng");
    const waiting = highlightedCages({ stage: "AwaitingCooperative", disputes: [dispute(3)] }, "trader");
    expect(waiting.get(3)).toBe("Bạn báo 45 kg, chờ HTX trả lời");
    expect(highlightedCages({ stage: "Agreed", disputes: [answered(3, "Reweighed", 46)] }, "trader").size).toBe(0);
  });

  it("puts the marked cages first, then every cage by its number", () => {
    const marks = new Map([[7, "x"], [3, "y"]]);
    expect(highlightedFirst([1, 2, 3, 4, 7, 8].map((number) => ({ number })), marks).map((c) => c.number)).toEqual([3, 7, 1, 2, 4, 8]);
  });
});

describe("the cooperative answers a reported cage", () => {
  it("counts a cage as weighed again when its kg changed, else it needs the reason to keep it", () => {
    const d = dispute(3);
    expect(disputeAnswer(d, 46, "")).toBe("reweighed");
    expect(disputeAnswer(d, 48.5, "")).toBe("open");
    expect(disputeAnswer(d, 48.5, "  ")).toBe("open");
    expect(disputeAnswer(d, 48.5, "Đúng số")).toBe("kept");
  });

  it("accepts a reason for a cage that is not on the sheet", () => {
    const d = dispute(3);
    expect(disputeAnswer(d, null, "Lồng này cân trùng")).toBe("kept");
    expect(disputeAnswer(d, null, "")).toBe("open");
    expect(keepLabel(d, null)).toBe("Bỏ lồng");
    expect(keepLabel(dispute(3, { cooperativeKg: 0 }), null)).toBe("Không cân");
    expect(answerStateText(d, null, "Lồng này cân trùng")).toBe("Bỏ lồng này: Lồng này cân trùng");
  });
});

describe("which cages the trader may report", () => {
  const cages = (...list: [number, number | null][]) => list.map(([number, kg]) => ({ id: `c${number}`, number, productId: null, kg, weighedAt: "" }));
  const mine = (...list: [number, number][]) => list.map(([number, kg]) => ({ id: `t${number}`, number, kg, weighedAt: "" }));

  it("lists only the cages either side weighed, not the empty rows of the sheet", () => {
    expect(reportableNumbers({ cages: cages([1, 50], [3, 45]), traderCages: mine([3, 45], [7, 40]) })).toEqual([1, 3, 7]);
    expect(reportableNumbers({ cages: [], traderCages: [] })).toEqual([]);
  });

  it("suggests the cages that differ or that only the trader weighed, and none whose kg is hidden", () => {
    expect(suggestedReports({ cages: cages([1, 50], [2, 48], [3, null]), traderCages: mine([1, 50], [2, 47], [3, 45], [4, 40]) })).toEqual([2, 4]);
  });
});

describe("the trader's list", () => {
  const row = (sheetCode: string, patch: Partial<TraderWeighingRow> = {}) =>
    ({ sheetId: sheetCode, sheetCode, agreed: false, stage: null, weighedKg: 100, weighedAt: "2026-12-02T09:00:00+07:00", ...patch }) as TraderWeighingRow;

  it("puts the sheets the cooperative sent and waits on first, keeping the server's order otherwise", () => {
    const rows = [
      row("L1", { stage: "Agreed" }),
      row("L2", { stage: "AwaitingCooperative" }),
      row("L3", { stage: "AwaitingTrader" }),
      row("L4", { stage: "Weighing" }),
      row("L5", { stage: "AwaitingTrader" }),
    ];
    expect(sortTraderRows(rows).map((r) => r.sheetCode)).toEqual(["L3", "L5", "L1", "L2", "L4"]);
  });

  it("knows the cooperative has sent the weighing from the time it did, not from the kg, which may be hidden", () => {
    expect(rowStage(row("L1", { agreed: true }))).toBe("Agreed");
    expect(rowStage(row("L2", { weighedAt: null, weighedKg: null }))).toBe("Weighing");
    expect(rowStage(row("L3", { weighedKg: null }))).toBe("AwaitingTrader");
  });
});
