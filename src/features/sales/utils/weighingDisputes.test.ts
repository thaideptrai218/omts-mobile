import type { LotCageDispute, LotWeighingSheetResponse, TraderWeighingRow } from "@/features/sales/models/LotWeighing";
import { describe, expect, it } from "vitest";

import { withCageSlots } from "@/features/sales/utils/cageSlots";
import {
  answerText, disputeAnswer, highlightedCages, highlightedFirst, openDisputes, rowStage, sortTraderRows, traderClaimText,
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
    expect(disputeAnswer(d, null, "Đúng số")).toBe("open");
  });
});

describe("the stage of a lot", () => {
  const sheet = (patch: Partial<LotWeighingSheetResponse>) =>
    ({ harvestedCages: 3, cageSlots: 3, cages: [], traderCages: [], traderName: "Anh Tư", agreement: null, weighedKg: 140, needsCompleting: false, ...patch }) as unknown as LotWeighingSheetResponse;

  it("keeps the server's stage and fills what an older server does not send", () => {
    const filled = withCageSlots(sheet({ stage: "AwaitingCooperative", round: 2, disputes: [dispute(3)], canDispute: false }));
    expect([filled.stage, filled.round, filled.disputes.length, filled.canDispute]).toEqual(["AwaitingCooperative", 2, 1, false]);
    expect(withCageSlots(sheet({})).disputes).toEqual([]);
  });

  it("works the stage out for an older server", () => {
    expect(withCageSlots(sheet({})).stage).toBe("AwaitingTrader");
    expect(withCageSlots(sheet({ weighedKg: null })).stage).toBe("Weighing");
    expect(withCageSlots(sheet({ needsCompleting: true })).stage).toBe("Weighing");
    expect(withCageSlots(sheet({ agreement: { agreedAt: "2026-12-02T09:00:00+07:00", agreedKg: 140 } })).stage).toBe("Agreed");
    expect(withCageSlots(sheet({ traderName: null })).stage).toBeNull();
  });
});

describe("the trader's list", () => {
  const row = (lotCode: string, patch: Partial<TraderWeighingRow> = {}) =>
    ({ lotId: lotCode, lotCode, agreed: false, weighedKg: 100, ...patch }) as TraderWeighingRow;

  it("puts the lots the cooperative sent and waits on first, keeping the server's order otherwise", () => {
    const rows = [
      row("L1", { stage: "Agreed" }),
      row("L2", { stage: "AwaitingCooperative" }),
      row("L3", { stage: "AwaitingTrader" }),
      row("L4", { stage: "Weighing" }),
      row("L5", { stage: "AwaitingTrader" }),
    ];
    expect(sortTraderRows(rows).map((r) => r.lotCode)).toEqual(["L3", "L5", "L1", "L2", "L4"]);
  });

  it("works the stage out of a row from an older server", () => {
    expect(rowStage(row("L1", { agreed: true }))).toBe("Agreed");
    expect(rowStage(row("L2", { weighedKg: null }))).toBe("Weighing");
    expect(rowStage(row("L3"))).toBe("AwaitingTrader");
  });
});
