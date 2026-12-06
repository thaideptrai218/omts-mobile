import type { ProvenanceCooperative } from "@/features/traceability/models/PublicOrigin";
import { describe, expect, it } from "vitest";

import { COOPERATIVE } from "@/constants/cooperative";
import { cooperativeInfo } from "@/features/account/utils/cooperativeInfo";

const profile = (over: Partial<ProvenanceCooperative> = {}): ProvenanceCooperative => ({
  fullName: "HTX Thủy Sản Trung Nam",
  shortName: null,
  yearEstablished: 2012,
  officeAddress: "Cái Rồng 4, đặc khu Vân Đồn",
  phoneNumber: "0333612888",
  email: "lienhe@htx.vn",
  website: null,
  socialLink: null,
  logoUrl: null,
  coverPhotoUrl: null,
  introduction: null,
  certifications: [],
  ...over,
});

describe("the cooperative details Zalo requires the app to show", () => {
  it("shows the profile the Owner keeps on the server", () => {
    expect(cooperativeInfo(profile())).toEqual({ name: "HTX Thủy Sản Trung Nam", address: "Cái Rồng 4, đặc khu Vân Đồn", phone: "0333612888", email: "lienhe@htx.vn" });
  });

  it("falls back to the app's own details when the profile cannot be loaded, so the section is never empty", () => {
    expect(cooperativeInfo(null)).toEqual({ name: COOPERATIVE.name, address: COOPERATIVE.address, phone: COOPERATIVE.phone, email: COOPERATIVE.email });
  });

  it("fills a blank field of the profile from the app's details", () => {
    const info = cooperativeInfo(profile({ officeAddress: "  ", phoneNumber: null, email: "" }));
    expect(info.address).toBe(COOPERATIVE.address);
    expect(info.phone).toBe(COOPERATIVE.phone);
    expect(info.email).toBe(COOPERATIVE.email);
  });
});
