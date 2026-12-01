import type { AttendanceScanBody } from "@/features/workforce/models/AttendanceSession";
import type { AttendanceScanned } from "@/features/workforce/models/WorkDayPlan";
import { describe, expect, it } from "vitest";

import { NOT_IN_ZALO_TEXT, runAttendanceScan, type ScanFlowDeps } from "@/features/workforce/utils/attendanceScanFlow";
import { ApiError } from "@/services/errors";
import { createSentScans } from "@/utils/sentScans";

const CODE = "OMTS-PLAN.0123456789abcdef0123456789abcdef.0123456789abcdef0123456789abcdef.IN.1790000000." + "A".repeat(64);
const OK: AttendanceScanned = { planId: "p", planCode: "KNL000123", action: "CheckIn", at: "2026-12-02T06:15:00+07:00", message: "ok", messageCode: "MSG-GEN-05", distanceMeters: 35 };

function deps(over: Partial<ScanFlowDeps> = {}) {
  const posted: AttendanceScanBody[] = [];
  const base: ScanFlowDeps = {
    guard: createSentScans(null),
    accessToken: async () => "access",
    locationToken: async () => "location",
    insideZalo: () => true,
    deviceId: () => "device-1",
    post: async (body) => { posted.push(body); return OK; },
  };
  return { posted, deps: { ...base, ...over } };
}

describe("runAttendanceScan", () => {
  it("posts the code with both tokens and the device id", async () => {
    const { posted, deps: d } = deps();
    const out = await runAttendanceScan("scan-1", CODE, d);
    expect(out).toEqual({ kind: "done", result: OK });
    expect(posted).toEqual([{ code: CODE, zaloAccessToken: "access", locationToken: "location", deviceId: "device-1" }]);
  });

  it("does not post again when the result page is mounted again for the same scan (Back to an old page)", async () => {
    const { posted, deps: d } = deps();
    await runAttendanceScan("scan-1", CODE, d);
    const again = await runAttendanceScan("scan-1", CODE, d);
    expect(again).toEqual({ kind: "already" });
    expect(posted).toHaveLength(1);
  });

  it("posts again for a new scan of the very same code (Quet lai)", async () => {
    const { posted, deps: d } = deps();
    await runAttendanceScan("scan-1", CODE, d);
    const out = await runAttendanceScan("scan-2", CODE, d);
    expect(out.kind).toBe("done");
    expect(posted).toHaveLength(2);
  });

  it("inside Zalo, a failed access token still sends the scan without tokens so the server keeps the attempt", async () => {
    const { posted, deps: d } = deps({
      accessToken: async () => null,
      locationToken: async () => null,
      post: async (body) => { posted.push(body); throw new ApiError(409, "MSG61", "x", { reasonCode: "LOCATION_REQUIRED", scanAttemptId: "sa1", requestDraft: { type: "MissedCheckIn", day: "2026-12-02", requestedTime: "06:15", scanAttemptId: "sa1", planId: "p", planCode: "KNL000123", reasonCode: "LOCATION_REQUIRED", reasonPlaceholder: "Lý do: ", distanceMeters: null } }); },
    });
    const out = await runAttendanceScan("scan-1", CODE, d);
    expect(posted).toEqual([{ code: CODE, zaloAccessToken: undefined, locationToken: undefined, deviceId: "device-1" }]);
    expect(out.kind === "refused" && out.refusal.requestDraft?.scanAttemptId).toBe("sa1");
    expect(out.kind === "refused" && out.refusal.locationHelp).toBe(true);
    expect(out.kind === "refused" && out.refusal.text).not.toBe(NOT_IN_ZALO_TEXT);
  });

  it("outside Zalo it stops with the outside-Zalo text and posts nothing", async () => {
    const { posted, deps: d } = deps({ accessToken: async () => null, insideZalo: () => false });
    const out = await runAttendanceScan("scan-1", CODE, d);
    expect(posted).toHaveLength(0);
    expect(out.kind === "refused" && out.refusal.text).toBe(NOT_IN_ZALO_TEXT);
  });

  it("turns a server refusal into a card with the reason, and a Zalo outage into a request without evidence", async () => {
    const tooFar = deps({ post: async () => { throw new ApiError(409, "MSG61", "Bạn đang cách nơi điểm danh 820 m.", { reasonCode: "TOO_FAR", distanceMeters: 820 }); } });
    const far = await runAttendanceScan("scan-1", CODE, tooFar.deps);
    expect(far.kind === "refused" && far.refusal.text).toContain("820 m");

    const outage = deps({ post: async () => { throw new ApiError(503, "MSG04", "Zalo did not answer"); }, now: () => new Date("2026-12-02T06:15:30+07:00") });
    const down = await runAttendanceScan("scan-2", CODE, outage.deps);
    expect(down.kind === "refused" && down.refusal.requestDraft).toMatchObject({ type: "MissedCheckIn", requestedTime: "06:15" });
  });
});
