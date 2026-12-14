import type { QualityClaimOffer, QualityClaimRow } from "@/features/claims/models/QualityClaim";
import { describe, expect, it } from "vitest";

import type { QualityClaimRound } from "@/features/claims/models/QualityClaim";
import { CLAIM_STATUS, claimBlocks, claimStatus, claimWindowOver, invoiceClaimOption, maxPriceCut, offerText, roundText } from "@/features/claims/utils/claimText";

const claim = (id: string, invoiceId: string, statusId: number, offer: QualityClaimOffer | null = null): QualityClaimRow => ({
  id,
  code: id.toUpperCase(),
  sentAt: "2026-12-01T08:00:00+07:00",
  statusId,
  status: "",
  description: "Hàu chết",
  photoCount: 1,
  offer,
  offerAmount: null,
  invoice: { id: invoiceId, code: `HD-${invoiceId}` },
  customer: null,
});

describe("claimBlocks", () => {
  it("marks an invoice returned when its claim was resolved by taking all the goods back", () => {
    const blocks = claimBlocks([claim("k1", "a", CLAIM_STATUS.resolved, "ReturnAllGoods")]);
    expect(blocks.get("a")).toEqual({ reason: "returned", claimId: "k1" });
  });

  it("does not block an invoice whose claim was resolved by a price cut, rejected or only accepted", () => {
    const blocks = claimBlocks([
      claim("k1", "a", CLAIM_STATUS.resolved, "PriceCutWholeInvoice"),
      claim("k2", "b", CLAIM_STATUS.rejected),
      claim("k3", "c", CLAIM_STATUS.accepted, "ReturnAllGoods"),
    ]);
    expect(blocks.size).toBe(0);
  });

  it("blocks an invoice while a claim waits for the cooperative or for the trader's answer to the offer", () => {
    const blocks = claimBlocks([claim("k1", "a", CLAIM_STATUS.awaiting), claim("k2", "b", CLAIM_STATUS.offerMade, "PriceCutWholeInvoice")]);
    expect([blocks.get("a")?.reason, blocks.get("b")?.reason]).toEqual(["waiting", "waiting"]);
  });

  it("blocks an invoice while a price cut asked by the trader waits for the cooperative", () => {
    expect(claimBlocks([claim("k1", "a", CLAIM_STATUS.priceCutRequested, "PriceCutWholeInvoice")]).get("a")?.reason).toBe("waiting");
  });

  it("keeps returned over a waiting claim of the same invoice, whatever the order", () => {
    const resolved = claim("k1", "a", CLAIM_STATUS.resolved, "ReturnAllGoods");
    const waiting = claim("k2", "a", CLAIM_STATUS.awaiting);
    expect(claimBlocks([resolved, waiting]).get("a")?.reason).toBe("returned");
    expect(claimBlocks([waiting, resolved]).get("a")?.reason).toBe("returned");
  });
});

describe("Lối gửi khiếu nại của hóa đơn (CLAIM-01)", () => {
  it("chỉ hiện lối gửi sau khi đã tải thành công danh sách khiếu nại", () => {
    expect(invoiceClaimOption("a", undefined, null).kind).toBe("pending");
    expect(invoiceClaimOption("a", undefined, new Map()).kind).toBe("ready");
  });

  it("mở khiếu nại đang có và kiểm hạn của hóa đơn chưa có khiếu nại", () => {
    const blocks = claimBlocks([claim("k1", "a", CLAIM_STATUS.awaiting)]);
    expect(invoiceClaimOption("a", undefined, blocks)).toMatchObject({ kind: "blocked", block: { claimId: "k1" } });
    expect(invoiceClaimOption("b", "2000-01-01", blocks).kind).toBe("late");
  });
});

describe("offerText", () => {
  it("names the amount of a price cut, and falls back to the plain offer without one", () => {
    expect(offerText("PriceCutWholeInvoice", 500_000)).toMatch(/^Giảm giá 500\.000.* cho cả hóa đơn$/);
    expect(offerText("PriceCutWholeInvoice", null)).toBe("Giảm giá cả hóa đơn");
    expect(offerText("ReturnAllGoods", null)).toBe("Trả lại toàn bộ hàng của hóa đơn");
  });
});

describe("claimStatus", () => {
  it("asks the trader to answer an offer, and tells staff the trader is to answer", () => {
    const offered = { statusId: CLAIM_STATUS.offerMade, status: "Offer made" };
    expect(claimStatus(offered, true).text).toBe("Chờ bạn trả lời");
    expect(claimStatus(offered).text).toBe("Chờ thương lái trả lời");
  });

  it("names every status of the offer flow in Vietnamese", () => {
    expect(claimStatus({ statusId: CLAIM_STATUS.priceCutRequested, status: "x" }, true).text).toBe("Chờ HTX duyệt giá");
    const texts = [CLAIM_STATUS.accepted, CLAIM_STATUS.offerDeclined, CLAIM_STATUS.resolved].map((statusId) => claimStatus({ statusId, status: "x" }).text);
    expect(texts).toEqual(["Đã thống nhất, chờ xử lý", "Không đồng ý đề xuất", "Đã xử lý"]);
  });
});

describe("roundText", () => {
  const round = (step: QualityClaimRound["step"], byTrader: boolean, offer: QualityClaimRound["offer"] = null, amount: number | null = null): QualityClaimRound =>
    ({ sortOrder: 1, step, byTrader, offer, amount, note: null, at: "2026-12-01T08:00:00+07:00" });

  it("tells each side who made the move", () => {
    const asked = round("ProposedPriceCut", true, "PriceCutWholeInvoice", 100_000);
    expect(roundText(asked, true)).toMatch(/^Bạn đề nghị giảm giá 100\.000.* cho cả hóa đơn\.$/);
    expect(roundText(asked, false)).toMatch(/^Thương lái đề nghị giảm giá 100\.000/);
  });

  it("says when the cooperative leaves the choice to the trader", () => {
    expect(roundText(round("Accepted", false), true)).toBe("HTX chấp nhận khiếu nại, để bạn chọn trả hàng hay giảm giá.");
    expect(roundText(round("Countered", false), true)).toBe("HTX chưa đồng ý mức giảm, mời bạn chọn lại.");
    expect(roundText(round("ChoseReturn", true, "ReturnAllGoods"), false)).toBe("Thương lái chọn trả lại toàn bộ hàng.");
    expect(roundText(round("Declined", true, "ReturnAllGoods"), true)).toBe("Bạn không đồng ý mức giảm, chọn trả lại toàn bộ hàng.");
  });
});

describe("maxPriceCut", () => {
  it("is half the invoice total, rounded down to the dong, as the backend checks", () => {
    expect(maxPriceCut(300_000)).toBe(150_000);
    expect(maxPriceCut(300_501)).toBe(150_250);
  });
});

describe("claimWindowOver", () => {
  it("keeps the whole last day open and closes the day after", () => {
    expect(claimWindowOver("2026-12-08", "2026-12-08")).toBe(false);
    expect(claimWindowOver("2026-12-08", "2026-12-09")).toBe(true);
  });

  it("stays open when the server sends no deadline", () => {
    expect(claimWindowOver(undefined, "2030-01-01")).toBe(false);
  });
});
