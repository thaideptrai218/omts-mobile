import type { PlanSeedingBatch, PlanSeedingRaft, PlanStatus, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import type { WorkShiftOption } from "@/features/workforce/models/WorkShift";
import { describe, expect, it } from "vitest";

import {
  askResponsibleText, attendanceOpen, batchesForRaft, canLockPlan, endsNextDay, expectedQuantityOf, invalidPlanField, minutesUntilStart, nextDay,
  planFormErrorText, planKindText, planLockRequestOf, planShiftText, planStatus, quantityDraft, raftBlock, recordGate, recordGateHint, RECORD_LOCK_TEXT,
  shiftFits, shiftHint, shiftText, shortfallOf, sourceRefusalOf, staffingWarning,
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
    expect(askResponsibleText({ responsible: { id: "a", name: "Lan" } })).toBe("Nhờ người phụ trách Lan chốt người.");
    expect(askResponsibleText(null)).toBe("Nhờ người phụ trách chốt người.");
  });

  it("calls the lock step “chốt người” on the record button and its hint", () => {
    expect(RECORD_LOCK_TEXT).toBe("Chốt người trước");
    const plan = { code: "KNL000007", workDate: "2026-12-09", responsible: { id: "a", name: "Lan" } };
    expect(recordGateHint({ ...plan, allowed: { canLock: true } as WorkDayPlan["allowed"] }, "needsLock", "ghi nhận thả giống"))
      .toBe("Kế hoạch KNL000007 chưa chốt người. Hãy chốt người trước rồi ghi nhận thả giống.");
    expect(recordGateHint({ ...plan, allowed: { canLock: false } as WorkDayPlan["allowed"] }, "needsLock", "ghi nhận thả giống"))
      .toBe("Kế hoạch KNL000007 chưa chốt người. Nhờ người phụ trách Lan chốt người.");
  });
});

describe("planLockRequestOf", () => {
  const refusal = (extra: Record<string, unknown>) => new ApiError(409, "MSG61", "x", { reasonCode: "PLAN_NOT_LOCKED", ...extra });

  it("reads the plan and the server sentence from PLAN_NOT_LOCKED, naming the step “chốt người”", () => {
    const detail = "Kế hoạch KNL000007 chưa chốt lịch. Hãy chốt lịch trước.";
    expect(planLockRequestOf(refusal({ planId: "p1", planCode: "KNL000007", detail })))
      .toEqual({ planId: "p1", planCode: "KNL000007", sentence: "Kế hoạch KNL000007 chưa chốt người. Hãy chốt người trước." });
  });

  it("falls back to the app sentence when the server text is English", () => {
    const request = planLockRequestOf(refusal({ planId: "p1", planCode: "KNL000007", detail: "Plan is not locked." }));
    expect(request?.sentence).toContain("chốt người");
  });

  it("ignores other errors and a refusal without a plan", () => {
    expect(planLockRequestOf(new ApiError(409, "MSG61", "x", { reasonCode: "PLAN_LOCKED", planId: "p1" }))).toBeNull();
    expect(planLockRequestOf(new ApiError(400, "MSG61", "x", { reasonCode: "PLAN_NOT_LOCKED", planId: "p1" }))).toBeNull();
    expect(planLockRequestOf(refusal({}))).toBeNull();
    expect(planLockRequestOf(new Error("boom"))).toBeNull();
  });
});

describe("planKindText", () => {
  it("names a plan of kind Other by its job type", () => {
    expect(planKindText({ kind: "Other", jobType: { id: "j", name: "Sửa bè" } })).toBe("Sửa bè");
    expect(planKindText({ kind: "Other", jobType: null })).toBe("Việc khác");
    expect(planKindText({ kind: "Nursery", jobType: null })).toBe("Ươm giống");
  });
});

describe("expectedQuantityOf", () => {
  it("reads Vietnamese numbers above 0 with at most 2 decimals, as the server takes them", () => {
    expect(expectedQuantityOf("12.000")).toBe(12000);
    expect(expectedQuantityOf("12,5")).toBe(12.5);
    expect(expectedQuantityOf("1,125")).toBeNull();
    expect(expectedQuantityOf("0")).toBeNull();
    expect(expectedQuantityOf("")).toBeNull();
  });

  it("prefills what is left in a form the parser reads back", () => {
    expect(expectedQuantityOf(quantityDraft(12000))).toBe(12000);
    expect(expectedQuantityOf(quantityDraft(10.129))).toBe(10.12);
  });
});

describe("raftBlock and batchesForRaft", () => {
  const raft = (over: Partial<PlanSeedingRaft> = {}): PlanSeedingRaft => ({
    id: "r", code: "B01", canSeed: true, reasonCode: null, reason: null, cycleProductId: null, cycleProductName: null, ...over,
  });
  const batch = (id: string, kindProductId: string | null): PlanSeedingBatch => ({
    id, code: id, readyOn: null, piecesLeft: 10, reservedByPlans: 0, available: 10, kindProductId, kindName: null,
  });

  it("gives the server reason for a raft that cannot be seeded", () => {
    expect(raftBlock(raft({ canSeed: false, reasonCode: "NO_FREE_LANE", reason: "Bè B01 không còn làn nào để thả giống." }), null)).toBe("Bè B01 không còn làn nào để thả giống.");
  });

  it("blocks a raft that farms another kind than the chosen batch", () => {
    const farming = raft({ cycleProductId: "sua", cycleProductName: "Hàu sữa" });
    expect(raftBlock(farming, "tt")).toBe("Đang nuôi Hàu sữa");
    expect(raftBlock(farming, "sua")).toBeUndefined();
    expect(raftBlock(raft(), "tt")).toBeUndefined();
  });

  it("keeps only the batches of the kind the raft farms", () => {
    const batches = [batch("a", "sua"), batch("b", "tt"), batch("c", null)];
    expect(batchesForRaft(batches, raft({ cycleProductId: "sua" })).map(b => b.id)).toEqual(["a", "c"]);
    expect(batchesForRaft(batches, raft()).map(b => b.id)).toEqual(["a", "b", "c"]);
    expect(batchesForRaft(batches, undefined)).toHaveLength(3);
  });
});

describe("planFormErrorText", () => {
  it("shows the server sentence of a seed refusal with what to do next", () => {
    const detail = "Đợt ươm UG0001 còn 100 mảnh, đã dành 40 mảnh cho các kế hoạch thả giống khác nên chỉ còn 60 mảnh; không thể dự kiến 80 mảnh.";
    const error = new ApiError(409, "MSG61", detail, { reasonCode: "BATCH_SHORT" });
    expect(sourceRefusalOf(error)).toBe("BATCH_SHORT");
    expect(planFormErrorText(error)).toBe(`${detail} Giảm số lượng hoặc chọn đợt ươm khác.`);
  });

  it("falls back to the app sentence when the server text is English", () => {
    const text = planFormErrorText(new ApiError(409, "MSG61", "Other kind.", { reasonCode: "BATCH_OTHER_KIND" }));
    expect(text).toContain("cùng loại hàu");
  });

  it("names the seed fields of a 400", () => {
    expect(planFormErrorText(new ApiError(400, "MSG01", "x", { field: "Source seed lot" }))).toContain("Lô giống nguồn");
  });

  it("names the job type, raft and work shift of a 400 for a Việc khác plan", () => {
    expect(planFormErrorText(new ApiError(400, "MSG01", "x", { field: "Job type" }))).toContain("Loại công việc (phải đang dùng");
    expect(planFormErrorText(new ApiError(400, "MSG01", "x", { field: "Raft" }))).toContain("bè đang dùng của vùng đã chọn");
    expect(planFormErrorText(new ApiError(400, "MSG01", "x", { field: "Work shift" }))).toContain("Ca làm việc");
  });

  it("tells the form which field the server refused", () => {
    expect(invalidPlanField(new ApiError(400, "MSG01", "x", { field: "Work shift" }))).toBe("Work shift");
    expect(invalidPlanField(new ApiError(409, "MSG61", "x", { reasonCode: "PLAN_LOCKED" }))).toBeNull();
    expect(invalidPlanField(new Error("boom"))).toBeNull();
  });

  it("leaves other errors to the common text", () => {
    expect(sourceRefusalOf(new ApiError(409, "MSG61", "x", { reasonCode: "PLAN_LOCKED" }))).toBeNull();
    expect(planFormErrorText(new ApiError(409, "MSG61", "x", { reasonCode: "PLAN_LOCKED" }))).toContain("đã chốt người");
  });
});

describe("work shifts of a plan", () => {
  const shift = (over: Partial<WorkShiftOption> = {}): WorkShiftOption => ({
    id: "s1", name: "Ca sáng", start: "06:00:00", end: "11:00:00", endsNextDay: false, durationMinutes: 300, breakMinutes: 30,
    checkInFrom: "05:45:00", checkInTo: "06:30:00", zones: [], isActive: true, inUse: false, rowVersion: "v", ...over,
  });

  it("offers active shifts of every zone or of the chosen zone", () => {
    expect(shiftFits(shift(), "z1")).toBe(true);
    expect(shiftFits(shift({ zones: [{ id: "z1", code: "V1", name: "Vùng 1" }] }), "z1")).toBe(true);
    expect(shiftFits(shift({ zones: [{ id: "z2", code: "V2", name: "Vùng 2" }] }), "z1")).toBe(false);
    expect(shiftFits(shift({ zones: [{ id: "z2", code: "V2", name: "Vùng 2" }] }), "")).toBe(true);
    expect(shiftFits(shift({ isActive: false }), "z1")).toBe(false);
  });

  it("names a shift with its hours, marking an overnight one", () => {
    expect(shiftText(shift())).toBe("Ca sáng · 06:00 – 11:00");
    expect(shiftText(shift({ name: "Ca đêm", start: "22:00:00", end: "06:00:00", endsNextDay: true }))).toBe("Ca đêm · 22:00 – 06:00 (hôm sau)");
  });

  it("explains the break and the check-in window under the picker", () => {
    expect(shiftHint(shift())).toBe("Giờ làm lấy từ ca Ca sáng, bạn vẫn sửa được. Trừ 30 phút nghỉ giữa ca khi tính công. Mã vào ca của kế hoạch chỉ quét được từ 05:45 đến 06:30.");
    expect(shiftHint(shift({ breakMinutes: 0 }))).not.toContain("nghỉ");
  });

  it("puts the end on the next day only for an overnight shift whose end is not after the start", () => {
    const night = shift({ start: "22:00:00", end: "06:00:00", endsNextDay: true });
    expect(endsNextDay("22:00", "06:00", night)).toBe(true);
    expect(endsNextDay("22:00", "23:30", night)).toBe(false);
    expect(endsNextDay("22:00", "06:00", shift())).toBe(false);
    expect(endsNextDay("22:00", "06:00", null)).toBe(false);
    expect(endsNextDay("", "06:00", night)).toBe(false);
  });

  it("finds the next day across months and years", () => {
    expect(nextDay("2026-12-09")).toBe("2026-12-10");
    expect(nextDay("2026-11-30")).toBe("2026-12-01");
    expect(nextDay("2026-12-31")).toBe("2027-01-01");
  });

  it("describes the shift of a plan on its detail", () => {
    const ref = { id: "s1", name: "Ca sáng", start: "06:00:00", end: "11:00:00", breakMinutes: 30, checkInFrom: "05:45:00", checkInTo: "06:30:00" };
    expect(planShiftText(ref)).toBe("Ca sáng (06:00 – 11:00) · nghỉ 30 phút · quét mã vào ca từ 05:45 đến 06:30");
    expect(planShiftText({ ...ref, name: "Ca đêm", start: "22:00:00", end: "06:00:00", breakMinutes: 0 }))
      .toBe("Ca đêm (22:00 – 06:00 hôm sau) · quét mã vào ca từ 05:45 đến 06:30");
  });
});
