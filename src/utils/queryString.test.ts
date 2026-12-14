import { describe, expect, it } from "vitest";
import { queryString } from "@/utils/queryString";

describe("queryString", () => {
  it("bỏ giá trị trống và mã hóa chữ có dấu", () => {
    expect(queryString({ search: "hàu sữa", from: "", to: null, page: 2, ok: false })).toBe("?search=h%C3%A0u%20s%E1%BB%AFa&page=2&ok=false");
  });
  it("mảng thành nhiều tham số cùng tên", () => {
    expect(queryString({ zoneIds: ["a", "b"] })).toBe("?zoneIds=a&zoneIds=b");
  });
  it("không có gì thì rỗng", () => {
    expect(queryString({ a: undefined, b: [] })).toBe("");
  });
});
