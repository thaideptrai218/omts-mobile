import { describe, expect, it } from "vitest";

import { noteServerDate, serverNow, serverOffsetMs } from "@/utils/serverClock";

describe("serverClock", () => {
  it("shifts local time by the offset of the last Date header", () => {
    const local = Date.parse("2026-12-02T06:00:00Z");
    noteServerDate("Wed, 02 Dec 2026 06:05:00 GMT", local);
    expect(serverOffsetMs()).toBe(5 * 60_000);
    expect(serverNow(local)).toBe(local + 5 * 60_000);
  });

  it("keeps the current offset when the header is missing or unreadable", () => {
    const local = Date.parse("2026-12-02T06:00:00Z");
    noteServerDate("Wed, 02 Dec 2026 06:01:00 GMT", local);
    noteServerDate(null, local);
    noteServerDate("not a date", local);
    expect(serverOffsetMs()).toBe(60_000);
  });
});
