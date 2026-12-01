import type { ProvenanceLot, ProvenancePage } from "@/features/traceability/models/PublicOrigin";
import { describe, expect, it } from "vitest";

import { certificationState, dayBadge, firstSeeding, mapLabel, mapText, publishedProducts, shellSize } from "@/features/traceability/utils/provenanceText";

const lot = (code: string, products: string[], published = true, seedings: string[] = []): ProvenanceLot => ({
  lotCode: code,
  products,
  originState: published ? "Published" : "Withdrawn",
  withdrawalDate: published ? null : "2026-11-20",
  message: published ? null : "Thông tin nguồn gốc của lô này đã được rút.",
  origin: published
    ? {
      harvestDate: "2026-11-30", raftCode: "B01", zoneName: "Vùng 1", map: null, daysOfFarming: 98,
      seedings: seedings.map((d) => ({ seedingDate: d, seedItemName: "Hàu giống", supplierName: "Trại giống A" })), harvestPhotoUrls: [], raftPhotoUrls: [],
    }
    : null,
});

describe("dayBadge", () => {
  it("counts the days from the first seeding, as the number of farming days", () => {
    expect(dayBadge("2026-08-24", "2026-08-24")).toBe("Ngày đầu");
    expect(dayBadge("2026-11-30", "2026-08-24")).toBe("Sau 98 ngày");
    expect(dayBadge("2026-11-30", null)).toBeNull();
  });

  it("takes the earliest seeding of the lot", () => {
    expect(firstSeeding(lot("L1", [], true, ["2026-09-01", "2026-08-24"]))).toBe("2026-08-24");
    expect(firstSeeding(lot("L2", [], false))).toBeNull();
  });
});

describe("publishedProducts", () => {
  it("names the products of the published lots once, leaving out withdrawn lots", () => {
    const page = { lots: [lot("L1", ["Hàu sữa"]), lot("L2", ["Hàu sữa", "Hàu thịt"]), lot("L3", ["Hàu giống"], false)] } as ProvenancePage;
    expect(publishedProducts(page)).toEqual(["Hàu sữa", "Hàu thịt"]);
  });
});

describe("shellSize", () => {
  const product = (min: number | null, max: number | null) => ({ name: "Hàu", description: null, sizeMinCm: min, sizeMaxCm: max, photoUrls: [] });
  it("reads the shell size of the catalogue", () => {
    expect(shellSize(product(8, 10))).toBe("8 đến 10 cm");
    expect(shellSize(product(8, null))).toBe("8 cm");
    expect(shellSize(product(null, null))).toBeNull();
  });
});

describe("map and certifications", () => {
  it("writes the map point as coordinates to paste into a map app, and says whose point it is", () => {
    expect(mapText({ latitude: 10.123456789, longitude: 106.5, source: "Raft" })).toBe("10.12346, 106.50000");
    expect(mapLabel({ latitude: 0, longitude: 0, source: "Zone" })).toMatch(/^Vị trí vùng nuôi/);
  });

  it("labels a certification with words, not only a colour", () => {
    const cert = { name: "VietGAP", number: null, issuer: null, expiryDate: null };
    expect(certificationState({ ...cert, state: "Valid" })).toEqual({ text: "Còn hiệu lực", tone: "success" });
    expect(certificationState({ ...cert, state: "ExpiringSoon" })).toEqual({ text: "Sắp hết hạn", tone: "warning" });
  });
});
