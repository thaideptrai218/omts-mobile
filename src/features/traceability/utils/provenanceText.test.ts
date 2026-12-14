import type {
  ProvenanceFarm, ProvenanceLot, ProvenanceOrigin, ProvenancePage, ProvenanceSeeding,
} from "@/features/traceability/models/PublicOrigin";
import { describe, expect, it } from "vitest";

import {
  careLabel, certificationState, dayBadge, firstSeeding, formatWaterReading, mapLabel, originPlaces, publishedProducts, seedingPhotosOn,
  seedSources, shellSize, valueRange,
} from "@/features/traceability/utils/provenanceText";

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
  it("says whose point the map shows: the raft, or the zone when the raft has none", () => {
    expect(mapLabel({ latitude: 0, longitude: 0, source: "Raft" })).toBe("Vị trí bè");
    expect(mapLabel({ latitude: 0, longitude: 0, source: "Zone" })).toMatch(/^Vị trí vùng nuôi/);
  });

  it("labels a certification with words, not only a colour", () => {
    const cert = { name: "VietGAP", number: null, issuer: null, expiryDate: null };
    expect(certificationState({ ...cert, state: "Valid" })).toEqual({ text: "Còn hiệu lực", tone: "success" });
    expect(certificationState({ ...cert, state: "ExpiringSoon" })).toEqual({ text: "Sắp hết hạn", tone: "warning" });
  });
});

const seeding: ProvenanceSeeding = { seedingDate: "2026-08-24", seedItemName: "Hàu giống", supplierName: "Trại giống A" };

describe("originPlaces (SCR-ORIGIN-01)", () => {
  it("ghép các nơi cấp giống, kèm mã số doanh nghiệp nếu có và bỏ tên trùng", () => {
    const company = { ...seeding, supplierName: "Cơ sở B", supplierTaxCode: "0123456789" };
    expect(originPlaces([seeding, company, company, seeding, { ...seeding, supplierName: null }])).toBe(
      "Trại giống A; Cơ sở B (Mã số doanh nghiệp: 0123456789)",
    );
  });

  it("báo chưa có thông tin khi danh sách trống hoặc không có tên nơi cấp", () => {
    expect(originPlaces([])).toBe("Chưa có thông tin");
    expect(originPlaces([{ ...seeding, supplierName: null }, { ...seeding, supplierName: " " }])).toBe("Chưa có thông tin");
  });
});

describe("seedSources (SCR-ORIGIN-01)", () => {
  it("giữ đợt gặp đầu tiên cho mỗi mã lô, nơi cấp và loại giống", () => {
    const first = { ...seeding, seedLotCode: "PN000123-1" };
    const second = { ...first, seedLotCode: "PN000123-2" };
    const otherSupplier = { ...first, supplierName: "Trại giống B" };
    const otherItem = { ...first, seedItemName: "Hàu Thái Bình Dương" };
    const repeat = { ...first, seedingDate: "2026-09-01", laneNumbers: [1, 3] };
    expect(seedSources([first, second, repeat, otherSupplier, otherItem])).toEqual([first, second, otherSupplier, otherItem]);
  });

  it("gộp các đợt cùng nguồn khi máy chủ chưa gửi mã lô giống", () => {
    expect(seedSources([seeding, { ...seeding, seedLotCode: null }])).toEqual([seeding]);
    expect(seedSources([])).toEqual([]);
  });
});

describe("careLabel (SCR-ORIGIN-01)", () => {
  it.each([
    ["FEEDING", "Cho ăn"],
    ["CLEANING", "Vệ sinh bè, lồng"],
    ["INSPECTION", "Kiểm tra bè"],
    ["DISEASE", "Phòng, trị bệnh"],
    ["REPAIR", "Sửa chữa bè"],
    ["OTHER", "Chăm sóc"],
    ["toString", "Chăm sóc"],
  ])("hiện nhãn công khai của %s", (type, label) => {
    expect(careLabel(type)).toBe(label);
  });
});

describe("formatWaterReading (SCR-ORIGIN-01)", () => {
  it("làm tròn số đo tới một chữ số thập phân và dùng dấu phẩy", () => {
    expect(formatWaterReading(31.05)).toBe("31,1");
    expect(formatWaterReading(8.05)).toBe("8,1");
    expect(formatWaterReading(29.12)).toBe("29,1");
  });

  it("giữ số nguyên và số không", () => {
    expect(formatWaterReading(29)).toBe("29");
    expect(formatWaterReading(0)).toBe("0");
  });
});

describe("valueRange (SCR-ORIGIN-01)", () => {
  it("lấy hai đầu khoảng, làm tròn tới một chữ số thập phân và dùng dấu phẩy", () => {
    expect(valueRange([8.17, 7.2, 6.92])).toBe("6,9 – 8,2");
  });

  it("chỉ hiện một số khi hai đầu khoảng trùng nhau sau khi định dạng", () => {
    expect(valueRange([7, 7])).toBe("7");
    expect(valueRange([7.01, 7.03])).toBe("7");
  });

  it("giữ số không và trả chuỗi rỗng khi chưa có số đo", () => {
    expect(valueRange([0])).toBe("0");
    expect(valueRange([])).toBe("");
  });
});

describe("seedingPhotosOn (SCR-ORIGIN-01)", () => {
  const origin: ProvenanceOrigin = {
    harvestDate: "2026-11-30", raftCode: "B01", zoneName: "Vùng 1", map: null, daysOfFarming: 98,
    seedings: [seeding], harvestPhotoUrls: [], raftPhotoUrls: [],
  };
  const farm: ProvenanceFarm = {
    zoneArea: null, raftLengthM: null, raftWidthM: null, raftLaneCount: 8, lotLaneCount: 3,
    seedings: [], care: [], water: [], nurseries: [],
  };

  it("lấy ảnh từ mọi bản ghi trùng ngày và bỏ ảnh của ngày khác", () => {
    const withPhotos: ProvenanceOrigin = {
      ...origin,
      farm: {
        ...farm,
        seedings: [
          { date: "2026-08-24", photoUrls: ["/giong-1.jpg"] },
          { date: "2026-09-01", photoUrls: ["/ngay-khac.jpg"] },
          { date: "2026-08-24", photoUrls: [] },
          { date: "2026-08-24", photoUrls: ["/giong-2.jpg"] },
        ],
      },
    };
    expect(seedingPhotosOn(withPhotos, "2026-08-24")).toEqual(["/giong-1.jpg", "/giong-2.jpg"]);
    expect(seedingPhotosOn(withPhotos, "2026-08-25")).toEqual([]);
  });

  it("trả danh sách trống khi chưa có dữ liệu vụ nuôi hoặc ảnh thả", () => {
    expect(seedingPhotosOn(origin, "2026-08-24")).toEqual([]);
    expect(seedingPhotosOn({ ...origin, farm: null }, "2026-08-24")).toEqual([]);
    expect(seedingPhotosOn({ ...origin, farm }, "2026-08-24")).toEqual([]);
  });
});
