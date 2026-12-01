import { describe, expect, it } from "vitest";

import { createSentScans, type SentScanStore } from "@/utils/sentScans";
import { ATTENDANCE_SCAN_PATH, routeForScan, withScanId } from "@/utils/scanTargets";

const fakeStore = (): SentScanStore & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); } };
};

describe("createSentScans", () => {
  it("remembers a sent scan so a re-mounted result page does not post again", () => {
    const store = fakeStore();
    const sent = createSentScans(store);
    expect(sent.has("scan-a")).toBe(false);
    sent.add("scan-a");
    expect(sent.has("scan-a")).toBe(true);
    // A page opened again after a reload still finds it in the session storage.
    expect(createSentScans(store).has("scan-a")).toBe(true);
  });

  it("treats a new scan of the same QR content as a new scan, because the id is per scan", () => {
    const sent = createSentScans(fakeStore());
    sent.add("scan-a");
    expect(sent.has("scan-b")).toBe(false);
  });

  it("keeps working in memory when the storage is missing, full or corrupt", () => {
    const none = createSentScans(null);
    none.add("x");
    expect(none.has("x")).toBe(true);
    const broken = createSentScans({ getItem: () => "{not json", setItem: () => { throw new Error("quota"); } });
    broken.add("y");
    expect(broken.has("y")).toBe(true);
    expect(broken.has("z")).toBe(false);
  });

  it("keeps only the most recent scans in the storage", () => {
    const store = fakeStore();
    const sent = createSentScans(store);
    for (let i = 0; i < 40; i++) sent.add(`s${i}`);
    const fresh = createSentScans(store);
    expect(fresh.has("s39")).toBe(true);
    expect(fresh.has("s0")).toBe(false);
  });
});

describe("withScanId", () => {
  const hex = "0123456789abcdef0123456789abcdef";
  const route = routeForScan(`OMTS-PLAN.${hex}.${hex}.IN.1790000000.${"A".repeat(64)}`)!;

  it("adds a scan id to the attendance route, so scanning the same code again is a new scan", () => {
    const first = withScanId(route, "id-1");
    const second = withScanId(route, "id-2");
    expect(first.startsWith(`${ATTENDANCE_SCAN_PATH}?code=`)).toBe(true);
    expect(first).toContain("&scan=id-1");
    expect(first).not.toBe(second);
    expect(new URLSearchParams(first.split("?")[1]).get("code")).toBe(new URLSearchParams(second.split("?")[1]).get("code"));
  });

  it("leaves other routes alone", () => {
    expect(withScanId("/trace?origin=abc", "id-1")).toBe("/trace?origin=abc");
  });
});
