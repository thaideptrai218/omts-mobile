import { describe, expect, it } from "vitest";

import { describeScanRefusal, fallbackRequestDraft, needsManualReason, reasonFinished, refusedReasonText, requestErrorText, scanSuccessLine } from "@/features/workforce/utils/attendanceScanText";
import { ApiError } from "@/services/errors";
import { routeForScan } from "@/utils/scanTargets";

/** MSG-GEN-09 (mã cũ MSG61): lý do ở `reasonCode`, câu tiếng Việt ở `detail`. */
const refused = (reasonCode: string, detail: string, extra: Record<string, unknown> = {}) => new ApiError(409, "MSG61", detail, { reasonCode, ...extra });
const DRAFT = { type: "MissedCheckIn" as const, day: "2026-12-02", requestedTime: "06:15", scanAttemptId: "sa1", planId: "p", planCode: "KNL000123", reasonCode: "TOO_FAR", reasonPlaceholder: "Tôi có mặt. Lý do: ", distanceMeters: 820 };

describe("describeScanRefusal", () => {
  it("shows the server sentence with the distance for TOO_FAR and keeps the request draft", () => {
    const r = describeScanRefusal(refused("TOO_FAR", "Bạn đang cách nơi điểm danh 820 m.", { distanceMeters: 820, allowedMeters: 150, scanAttemptId: "sa1", requestDraft: DRAFT }));
    expect(r.text).toBe("Bạn đang cách nơi điểm danh 820 m.");
    expect(r.distanceMeters).toBe(820);
    expect(r.scanAttemptId).toBe("sa1");
    expect(r.requestDraft?.reasonPlaceholder).toBe("Tôi có mặt. Lý do: ");
  });

  it("builds the distance sentence itself when an older server sends English", () => {
    const r = describeScanRefusal(refused("TOO_FAR", "Too far", { distanceMeters: 1250 }));
    expect(r.text).toContain("1,3 km");
  });

  it("asks to turn location on, offers the settings button and the request for LOCATION_REQUIRED", () => {
    const r = describeScanRefusal(refused("LOCATION_REQUIRED", "x", { scanAttemptId: "sa1", requestDraft: DRAFT }));
    expect(r.text).toContain("bật định vị");
    expect(r.locationHelp).toBe(true);
    expect(r.requestDraft).not.toBeNull();
  });

  it.each([
    ["DEVICE_USED", "đã chấm công cho người khác"],
    ["SESSION_CLOSED", "đã đóng hoặc đã hết giờ"],
    ["STILL_CHECKED_IN", "chưa chấm công ra"],
    ["WRONG_PLAN", "kế hoạch khác"],
    ["OUTSIDE_CHECK_IN_WINDOW", "giờ vào ca"],
    ["PLAN_NOT_LOCKED", "chốt người"],
    ["PLAN_CLOSED", "đã hoàn thành hoặc đã hủy"],
  ])("explains %s", (code, part) => {
    const r = describeScanRefusal(refused(code, "English"));
    expect(r.text).toContain(part);
    expect(r.locationHelp).toBe(false);
  });

  it("explains an expired code, sent as MSG-LABOR-13 with reasonCode CODE_EXPIRED", () => {
    const r = describeScanRefusal(new ApiError(400, "MSG-LABOR-13", "x", { field: "QR code", reasonCode: "CODE_EXPIRED", scanAttemptId: "sa2" }));
    expect(r.text).toContain("hết hạn");
    expect(r.scanAttemptId).toBe("sa2");
  });

  it("explains a person who is not on the plan and a missing device id", () => {
    expect(describeScanRefusal(new ApiError(400, "MSG01", "x", { field: "Plan member" })).text).toContain("chưa được xác nhận trong kế hoạch");
    expect(describeScanRefusal(new ApiError(400, "MSG01", "x", { field: "Device ID" })).text).toContain("điện thoại");
  });

  it("says the time is already recorded for a conflict without a reason", () => {
    expect(describeScanRefusal(new ApiError(409, "MSG03", "x")).text).toContain("đã được ghi");
  });

  it("uses the general sentences for network failure and has no draft", () => {
    const r = describeScanRefusal(new Error("boom"));
    expect(r.requestDraft).toBeNull();
    expect(r.text.length).toBeGreaterThan(0);
  });

  it("ignores a malformed request draft", () => {
    expect(describeScanRefusal(refused("TOO_FAR", "Bạn đang cách 5 m", { requestDraft: { scanAttemptId: 5 } })).requestDraft).toBeNull();
  });

  it("names the four hour cap when a session cannot be extended", () => {
    expect(describeScanRefusal(refused("SESSION_TOO_LONG", "x")).text).toContain("4 giờ");
  });
});

describe("session texts for the person in charge", () => {
  it("shows the server reason and falls back to an app sentence per code", () => {
    expect(refusedReasonText({ reasonCode: "TOO_FAR", reason: "Quá xa nơi điểm danh" })).toBe("Quá xa nơi điểm danh");
    expect(refusedReasonText({ reasonCode: "DEVICE_USED", reason: "Device used" })).toContain("Điện thoại");
    expect(refusedReasonText({ reasonCode: "NEW_CODE", reason: "" })).toBe("Bị từ chối");
  });
  it("detects the server asking for a reason on a manual record", () => {
    expect(needsManualReason(new ApiError(400, "MSG01", "x", { field: "Reason" }))).toBe(true);
    expect(needsManualReason(new ApiError(400, "MSG01", "x", { field: "Other" }))).toBe(false);
    expect(needsManualReason(new Error("x"))).toBe(false);
  });
});

describe("scan success and request reason", () => {
  it("writes the success line with and without a distance", () => {
    expect(scanSuccessLine("KNL000123", "06:15", true, 35)).toBe("Vào ca lúc 06:15 ở kế hoạch KNL000123, cách nơi điểm danh 35 m.");
    expect(scanSuccessLine("KNL000123", "11:00", false, null)).toBe("Ra ca lúc 11:00 ở kế hoạch KNL000123.");
  });
  it("needs the employee to write past the suggested start", () => {
    expect(reasonFinished(DRAFT, "Tôi có mặt. Lý do: ")).toBe(false);
    expect(reasonFinished(DRAFT, "")).toBe(false);
    expect(reasonFinished(DRAFT, "Tôi có mặt. Lý do: điện thoại hết pin")).toBe(true);
  });
});

describe("routeForScan for session codes", () => {
  const hex = "0123456789abcdef0123456789abcdef";
  const mac = "A".repeat(64);
  it("recognises the session code and the older code without a session", () => {
    expect(routeForScan(`OMTS-PLAN.${hex}.${hex}.IN.1790000000.${mac}`)).toContain("/account/attendance-scan?code=");
    expect(routeForScan(`OMTS-PLAN.${hex}.OUT.1790000000.${mac}`)).toContain("/account/attendance-scan?code=");
  });
  it("does not treat a malformed code as an attendance code", () => {
    expect(routeForScan(`OMTS-PLAN.${hex}.${hex}.SIDEWAYS.1790000000.${mac}`)).toBeNull();
  });
});

describe("service failures of a scan", () => {
  const CODE = "OMTS-PLAN.0123456789abcdef0123456789abcdef.0123456789abcdef0123456789abcdef.OUT.1790000000." + "A".repeat(64);
  const NOW = new Date("2026-12-02T06:15:30+07:00");

  it("shows Vietnamese text when Zalo does not answer, whatever the English detail says, and offers a request without evidence", () => {
    const r = describeScanRefusal(new ApiError(503, "MSG04", "Zalo did not answer"), CODE, NOW);
    expect(r.text).toContain("Zalo chưa trả lời");
    expect(r.requestDraft).toMatchObject({ type: "MissedCheckOut", day: "2026-12-02", requestedTime: "06:15", planCode: "" });
    expect(r.requestDraft?.scanAttemptId).toBeUndefined();
    expect(r.hint).toBeNull();
  });
  it("offers no request when the scanned text is not an attendance code", () => {
    expect(describeScanRefusal(new ApiError(503, "MSG04", "x"), "not-a-code", NOW).requestDraft).toBeNull();
    expect(fallbackRequestDraft("OMTS-PLAN.a.b.IN.1.c", NOW)?.type).toBe("MissedCheckIn");
  });
  it("tells the employee they scanned too fast on 429, with no scan-again hint", () => {
    const r = describeScanRefusal(new ApiError(429, "TOO_MANY_REQUESTS", "x"));
    expect(r.text).toBe("Bạn quét quá nhanh, thử lại sau ít phút.");
    expect(r.hint).toBeNull();
  });
  it("gives a hint that fits each case", () => {
    expect(describeScanRefusal(new ApiError(409, "MSG03", "x")).hint).toBeNull();
    expect(describeScanRefusal(new ApiError(400, "MSG-LABOR-13", "x", { reasonCode: "CODE_EXPIRED", requestDraft: DRAFT, scanAttemptId: "sa1" })).hint).toContain("Quét lại mã đang hiện");
    expect(describeScanRefusal(refused("SESSION_CLOSED", "x")).hint).toContain("mở mã mới");
    expect(describeScanRefusal(refused("STILL_CHECKED_IN", "x")).hint).toContain("điểm danh hộ");
    // The request button is the next step when the server kept the scan: no extra hint.
    expect(describeScanRefusal(refused("TOO_FAR", "Bạn đang cách nơi điểm danh 820 m.", { scanAttemptId: "sa1", requestDraft: DRAFT })).hint).toBeNull();
  });
  it("keeps the request draft when the location is missing and the server sends a null distance", () => {
    const r = describeScanRefusal(refused("LOCATION_REQUIRED", "x", { scanAttemptId: "sa1", requestDraft: { ...DRAFT, distanceMeters: null } }));
    expect(r.requestDraft?.distanceMeters).toBeNull();
  });
});

describe("requestErrorText", () => {
  it("says a request already exists for the scan when the server returns existingId", () => {
    expect(requestErrorText(new ApiError(409, "MSG03", "x", { existingId: "r1" }))).toContain("Bạn đã gửi yêu cầu cho lần quét này");
  });
  it("explains a missing employee profile and a bad time window", () => {
    expect(requestErrorText(new ApiError(403, "MSG02", "x"))).toContain("chưa gắn hồ sơ nhân viên");
    expect(requestErrorText(new ApiError(400, "MSG01", "x", { field: "Scan attempt" }))).toContain("30 phút");
  });
  it("falls back to the general sentences", () => {
    expect(requestErrorText(new Error("boom")).length).toBeGreaterThan(0);
  });
});
