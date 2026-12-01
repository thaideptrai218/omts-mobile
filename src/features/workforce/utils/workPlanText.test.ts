import type { PlanStatus, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { describe, expect, it } from "vitest";

import {
  askResponsibleText, attendanceOpen, canLockPlan, minutesUntilStart, planLockRequestOf, planStatus, recordGate, shortfallOf, staffingWarning,
} from "@/features/workforce/utils/workPlanText";
import { ApiError } from "@/services/errors";

const staffing = (over: Partial<WorkDayPlan["staffing"]> = {}): WorkDayPlan["staffing"] => ({
  required: 5, confirmed: 3, outsiders: 0, present: 3, missing: 2, invited: 0, full: false, ...over,
});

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

describe("staffingWarning", () => {
  it("prefers the server warning and falls back to the counted shortage for an older server", () => {
    expect(staffingWarning({ status: "Staffing", staffing: staffing({ warning: "Thiếu 2 người" }) })).toBe("Thiếu 2 người");
    expect(staffingWarning({ status: "Staffing", staffing: staffing() })).toBe("Thiếu 2 người");
    expect(staffingWarning({ status: "Ready", staffing: staffing({ missing: 0, full: true, warning: null }) })).toBeNull();
  });

  it("does not warn about a closed plan", () => {
    expect(staffingWarning({ status: "Completed", staffing: staffing({ warning: "Thiếu 2 người" }) })).toBeNull();
    expect(staffingWarning({ status: "Cancelled", staffing: staffing() })).toBeNull();
  });
});

describe("minutesUntilStart", () => {
  const now = Date.parse("2026-12-02T06:00:00+07:00");

  it("returns whole minutes left before the plan starts", () => {
    expect(minutesUntilStart({ startsAt: "2026-12-02T06:12:30+07:00" }, now)).toBe(12);
  });

  it("returns null without a start time or after it has passed", () => {
    expect(minutesUntilStart({ startsAt: null }, now)).toBeNull();
    expect(minutesUntilStart({ startsAt: "2026-12-02T05:00:00+07:00" }, now)).toBeNull();
  });
});

describe("recordGate", () => {
  const today = "2026-12-02";
  const allowed = (over: Partial<WorkDayPlan["allowed"]> = {}): WorkDayPlan["allowed"] => ({
    canEdit: true, canCancel: true, canComplete: false, canStaff: true, canSetRequiredPeople: true, canPayOutsiders: false, canLock: true, ...over,
  });
  const plan = (status: PlanStatus, workDate: string, over: Partial<WorkDayPlan["allowed"]> = {}) => ({ status, workDate, allowed: allowed(over) });

  it("asks to lock an unlocked plan of today", () => {
    expect(recordGate(plan("Staffing", "2026-12-02"), today)).toBe("needsLock");
    expect(recordGate(plan("Ready", "2026-12-02T00:00:00"), today)).toBe("needsLock");
  });

  it("says not yet for a plan of a later day, locked or not", () => {
    expect(recordGate(plan("Ready", "2026-12-05"), today)).toBe("notYet");
    expect(recordGate(plan("Staffing", "2026-12-03T00:00:00"), today)).toBe("notYet");
    expect(recordGate(plan("Locked", "2026-12-03"), today)).toBe("notYet");
  });

  it("lets a locked, running or closed plan of today record", () => {
    for (const status of ["Locked", "InProgress", "Completed", "Cancelled"] as const) expect(recordGate(plan(status, "2026-12-02"), today)).toBe("open");
  });

  it("does not gate a plan of a past day", () => {
    expect(recordGate(plan("Ready", "2026-12-01"), today)).toBe("open");
    expect(recordGate(plan("Staffing", "2026-12-01T00:00:00"), today)).toBe("open");
  });

  it("does not gate when the server has no locking", () => {
    expect(recordGate(plan("Ready", "2026-12-02", { canLock: undefined }), today)).toBe("open");
    expect(recordGate(plan("Ready", "2026-12-05", { canLock: undefined }), today)).toBe("open");
    expect(recordGate(plan("Ready", "2026-12-02", { canLock: false, canUnlock: false }), today)).toBe("needsLock");
  });
});

describe("canLockPlan and askResponsibleText", () => {
  it("only refuses a user the server says cannot lock", () => {
    expect(canLockPlan({ allowed: { canLock: false } as WorkDayPlan["allowed"] })).toBe(false);
    expect(canLockPlan({ allowed: { canLock: true } as WorkDayPlan["allowed"] })).toBe(true);
    expect(canLockPlan(null)).toBe(true);
  });

  it("names the responsible person", () => {
    expect(askResponsibleText({ responsible: { id: "a", name: "Lan" } })).toBe("Nhờ người phụ trách Lan chốt lịch.");
    expect(askResponsibleText(null)).toBe("Nhờ người phụ trách chốt lịch.");
  });
});

describe("planLockRequestOf", () => {
  const refusal = (extra: Record<string, unknown>) => new ApiError(409, "MSG61", "x", { reasonCode: "PLAN_NOT_LOCKED", ...extra });

  it("reads the plan and the server sentence from PLAN_NOT_LOCKED", () => {
    const detail = "Hãy chốt lịch KNL000007 trước khi ghi nhận.";
    expect(planLockRequestOf(refusal({ planId: "p1", planCode: "KNL000007", detail }))).toEqual({ planId: "p1", planCode: "KNL000007", sentence: detail });
  });

  it("falls back to the app sentence when the server text is English", () => {
    const request = planLockRequestOf(refusal({ planId: "p1", planCode: "KNL000007", detail: "Plan is not locked." }));
    expect(request?.sentence).toContain("chốt lịch");
  });

  it("ignores other errors and a refusal without a plan", () => {
    expect(planLockRequestOf(new ApiError(409, "MSG61", "x", { reasonCode: "PLAN_LOCKED", planId: "p1" }))).toBeNull();
    expect(planLockRequestOf(new ApiError(400, "MSG61", "x", { reasonCode: "PLAN_NOT_LOCKED", planId: "p1" }))).toBeNull();
    expect(planLockRequestOf(refusal({}))).toBeNull();
    expect(planLockRequestOf(new Error("boom"))).toBeNull();
  });
});
