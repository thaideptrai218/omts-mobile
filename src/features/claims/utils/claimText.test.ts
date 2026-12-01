import type { QualityClaimOffer, QualityClaimRow } from "@/features/claims/models/QualityClaim";
import { describe, expect, it } from "vitest";

import { CLAIM_STATUS, claimBlocks, claimStatus, offerText } from "@/features/claims/utils/claimText";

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

  it("keeps returned over a waiting claim of the same invoice, whatever the order", () => {
    const resolved = claim("k1", "a", CLAIM_STATUS.resolved, "ReturnAllGoods");
    const waiting = claim("k2", "a", CLAIM_STATUS.awaiting);
    expect(claimBlocks([resolved, waiting]).get("a")?.reason).toBe("returned");
    expect(claimBlocks([waiting, resolved]).get("a")?.reason).toBe("returned");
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
    const texts = [CLAIM_STATUS.accepted, CLAIM_STATUS.offerDeclined, CLAIM_STATUS.resolved].map((statusId) => claimStatus({ statusId, status: "x" }).text);
    expect(texts).toEqual(["Đã đồng ý đề xuất", "Không đồng ý đề xuất", "Đã xử lý"]);
  });
});
