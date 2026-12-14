import { describe, expect, it } from "vitest";
import { launchTracePath, traceLookupTarget } from "./traceLookup";

const token = globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 22);

describe("Tra cứu nguồn gốc theo mã hóa đơn và mã QR", () => {
  it("chuẩn hóa mã hóa đơn theo BR-SALE-08 và nhận cùng định dạng với bản web", () => {
    expect(traceLookupTarget(" hd 000001 ")).toEqual({ kind: "invoice", code: "HD000001" });
    expect(traceLookupTarget("HD123456789012")?.kind).toBe("invoice");
    expect(traceLookupTarget("HD12-A")).toBeNull();
  });

  it("giữ cách nhận mã QR trần, link truy xuất và link mở app", () => {
    for (const value of [token, `https://example.test/origin/${token}`, `https://example.test/?origin=${token}`]) {
      expect(traceLookupTarget(value)).toEqual({ kind: "origin", token });
    }
    expect(traceLookupTarget(`HD${"1".repeat(20)}`)?.kind).toBe("origin");
  });

  it("chỉ mở trang truy xuất lúc khởi động khi query có mã QR hợp lệ", () => {
    expect(launchTracePath(`?env=TESTING_LOCAL&origin=${token}`)).toBe(`/trace?env=TESTING_LOCAL&origin=${token}`);
    expect(launchTracePath("?origin=HD000001")).toBeNull();
    expect(launchTracePath(`?origin=${encodeURIComponent(`https://example.test/origin/${token}`)}`)).toBeNull();
    expect(launchTracePath("?env=test")).toBeNull();
  });
});
