import type { PlanStatus, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { describe, expect, it } from "vitest";

import { attendanceOpen, minutesUntilStart, notLockedPlan, planStatus, shortfallOf, staffingNotice, supportsLocking } from "@/features/workforce/utils/workPlanText";
import { ApiError } from "@/services/errors";

describe("planStatus", () => {
  it("labels every status including the locked one", () => {
    const labels: Record<PlanStatus, string> = {
      Staffing: "Chưa đủ người", Ready: "Đủ người", Locked: "Đã chốt", InProgress: "Đang làm", Completed: "Hoàn thành", Cancelled: "Đã hủy",
    };
    for (const [status, text] of Object.entries(labels)) expect(planStatus(status as PlanStatus).text).toBe(text);
  });
});

describe("attendanceOpen", () => {
  it("opens the attendance QR only after the plan is locked", () => {
    expect(attendanceOpen({ status: "Staffing" })).toBe(false);
    expect(attendanceOpen({ status: "Ready" })).toBe(false);
    expect(attendanceOpen({ status: "Locked" })).toBe(true);
    expect(attendanceOpen({ status: "InProgress" })).toBe(true);
  });
});

describe("notLockedPlan", () => {
  it("reads the plan to lock from PLAN_NOT_LOCKED", () => {
    const error = new ApiError(409, "MSG61", "Hãy chốt lịch trước.", { reasonCode: "PLAN_NOT_LOCKED", planId: "p1", planCode: "KNL000001" });
    expect(notLockedPlan(error)).toEqual({ planId: "p1", planCode: "KNL000001" });
    const attendance = new ApiError(409, "MSG61", "x", { reasonCode: "PLAN_NOT_LOCKED", workDayPlanId: "p2", workDayPlanCode: "KNL000002" });
    expect(notLockedPlan(attendance)).toEqual({ planId: "p2", planCode: "KNL000002" });
  });

  it("reports an unknown plan when the server names none, and ignores other errors", () => {
    expect(notLockedPlan(new ApiError(409, "MSG61", "x", { reasonCode: "PLAN_NOT_LOCKED", plans: [] }))).toEqual({ planId: null, planCode: null });
    expect(notLockedPlan(new ApiError(409, "MSG61", "x", { reasonCode: "PLAN_LOCKED" }))).toBeNull();
    expect(notLockedPlan(new Error("boom"))).toBeNull();
  });
});

describe("shortfallOf", () => {
  it("reads the missing head count from CONFIRM_SHORT", () => {
    expect(shortfallOf(new ApiError(409, "MSG61", "x", { reasonCode: "CONFIRM_SHORT", missing: 2, required: 5, present: 3 }))).toBe(2);
  });

  it("ignores every other error", () => {
    expect(shortfallOf(new ApiError(409, "MSG61", "x", { reasonCode: "PLAN_LOCKED" }))).toBeNull();
    expect(shortfallOf(new ApiError(409, "MSG61", "x", { reasonCode: "CONFIRM_SHORT" }))).toBeNull();
    expect(shortfallOf(new Error("boom"))).toBeNull();
  });
});

describe("staffingNotice", () => {
  it("adds exactly one period after the server warning", () => {
    expect(staffingNotice("Thiếu 2 người")).toMatch(/^Thiếu 2 người\. Chỉ là cảnh báo: vẫn chấm công và ghi nhận được\./);
    expect(staffingNotice("Thiếu 2 người. ")).toMatch(/^Thiếu 2 người\. Chỉ là cảnh báo/);
  });
});

describe("supportsLocking", () => {
  const allowed = (extra: Partial<WorkDayPlan["allowed"]>) => ({
    allowed: { canEdit: true, canCancel: true, canComplete: false, canStaff: true, canSetRequiredPeople: true, canPayOutsiders: true, ...extra },
  });

  it("is true only for a backend that sends the lock flags", () => {
    expect(supportsLocking(allowed({}))).toBe(false);
    expect(supportsLocking(allowed({ canLock: false }))).toBe(true);
    expect(supportsLocking(allowed({ canUnlock: true }))).toBe(true);
  });
});

describe("minutesUntilStart", () => {
  const now = Date.parse("2026-12-02T06:00:00+07:00");

  it("returns whole minutes left before the plan starts", () => {
    expect(minutesUntilStart({ startsAt: "2026-12-02T06:12:30+07:00" }, now)).toBe(12);
  });

  it("returns 0 inside the last minute", () => {
    expect(minutesUntilStart({ startsAt: "2026-12-02T06:00:40+07:00" }, now)).toBe(0);
  });

  it("returns null without a start time or after it has passed", () => {
    expect(minutesUntilStart({ startsAt: null }, now)).toBeNull();
    expect(minutesUntilStart({ startsAt: "2026-12-02T05:00:00+07:00" }, now)).toBeNull();
  });
});
