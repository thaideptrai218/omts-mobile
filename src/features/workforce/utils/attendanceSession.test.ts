import type { AttendanceSession } from "@/features/workforce/models/AttendanceSession";
import type { PlanMember, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { describe, expect, it } from "vitest";

import {
  canExtendSession, canOpenSession, CODE_EARLY_MS, countdownText, distanceLabel, distanceText, MAX_SESSION_MS, pendingMembers, ringFraction, scannedText, serverOffsetMs,
  clampPollMs, codeDeadline, isEndedSession, MIN_POLL_MS, POLL_MS, sessionRemainingMs, sessionState, shouldApplyPoll, shouldReplaceCode, wasRefused,
} from "@/features/workforce/utils/attendanceSession";

const T0 = Date.parse("2026-12-02T06:00:00+07:00");
const session = (over: Partial<AttendanceSession> = {}): AttendanceSession => ({
  id: "s", planId: "p", planCode: "KNL000123", action: "CheckIn", openedAt: new Date(T0).toISOString(), expiresAt: new Date(T0 + 15 * 60000).toISOString(), closedAt: null,
  isOpen: true, openedBy: "A", locationSource: "Zalo", accuracyMeters: null, radiusMeters: 150, requireLocation: true, memberCount: 5, scannedCount: 3, ...over,
});

describe("countdownText", () => {
  it("shows minutes and seconds, padded", () => {
    expect(countdownText(0)).toBe("00:00");
    expect(countdownText(65_000)).toBe("01:05");
    expect(countdownText(14 * 60000 + 59_001)).toBe("15:00");
  });
  it("lets minutes pass 59 for a four hour session and never goes negative", () => {
    expect(countdownText(MAX_SESSION_MS)).toBe("240:00");
    expect(countdownText(-5000)).toBe("00:00");
  });
});

describe("ringFraction and shouldReplaceCode", () => {
  it("runs from full to empty over the code lifetime and clamps", () => {
    expect(ringFraction(T0 + 30_000, 30_000, T0)).toBe(1);
    expect(ringFraction(T0 + 30_000, 30_000, T0 + 15_000)).toBe(0.5);
    expect(ringFraction(T0 + 30_000, 30_000, T0 + 40_000)).toBe(0);
    expect(ringFraction(T0, 0, T0)).toBe(0);
  });
  it("asks for a new code when there is none or the shown one is about to expire", () => {
    expect(shouldReplaceCode(null, T0)).toBe(true);
    expect(shouldReplaceCode({ until: T0 + 30_000 }, T0)).toBe(false);
    expect(shouldReplaceCode({ until: T0 + CODE_EARLY_MS }, T0)).toBe(true);
    expect(shouldReplaceCode({ until: T0 - 1 }, T0)).toBe(true);
  });
});

describe("session state and countdown", () => {
  it("is open when the server says so and still sends a code, ended without a code, closed once closed", () => {
    expect(sessionState(session(), true)).toBe("open");
    expect(sessionState(session(), false)).toBe("ended");
    expect(sessionState(session({ isOpen: false }), true)).toBe("ended");
    expect(sessionState(session({ closedAt: new Date(T0).toISOString(), isOpen: false }), false)).toBe("closed");
  });
  it("does not let the device clock decide: past the end time by the phone clock it stays open until the server says otherwise", () => {
    expect(sessionState(session({ expiresAt: new Date(T0 - 60_000).toISOString() }), true)).toBe("open");
  });
  it("is closed when the server no longer has the session (404 on the poll), even though the last answer said open", () => {
    expect(sessionState(session(), true, true)).toBe("closed");
  });
  it("counts the remaining time, zero when ended or closed", () => {
    expect(sessionRemainingMs(session(), T0 + 60_000)).toBe(14 * 60000);
    expect(sessionRemainingMs(session(), T0 + 20 * 60000)).toBe(0);
    expect(sessionRemainingMs(session({ closedAt: new Date(T0).toISOString() }), T0)).toBe(0);
  });
  it("corrects the countdown for a phone clock that is off from the server clock", () => {
    // Code issued at server time T0, received when the phone clock read T0 - 120 s (phone 2 minutes slow).
    const code = { expiresAt: new Date(T0 + 30_000).toISOString(), lifetimeSeconds: 30 };
    const offset = serverOffsetMs(code, T0 - 120_000);
    expect(offset).toBe(120_000);
    expect(sessionRemainingMs(session(), T0 - 120_000 + 60_000, offset)).toBe(14 * 60000);
    expect(serverOffsetMs(null, T0)).toBe(0);
  });
  it("offers Gia han until the session reaches four hours from opening", () => {
    expect(canExtendSession(session())).toBe(true);
    expect(canExtendSession(session({ expiresAt: new Date(T0 + MAX_SESSION_MS - 1).toISOString() }))).toBe(true);
    expect(canExtendSession(session({ expiresAt: new Date(T0 + MAX_SESSION_MS).toISOString() }))).toBe(false);
    expect(canExtendSession(session({ closedAt: new Date(T0).toISOString() }))).toBe(false);
  });
  it("trusts canExtend of the server when it is sent", () => {
    expect(canExtendSession(session({ canExtend: false }))).toBe(false);
    expect(canExtendSession(session({ canExtend: true, expiresAt: new Date(T0 + MAX_SESSION_MS).toISOString() }))).toBe(true);
    expect(canExtendSession(session({ canExtend: true, closedAt: new Date(T0).toISOString() }))).toBe(false);
  });
  it("writes the scanned counter", () => {
    expect(scannedText(session())).toBe("Đã quét 3/5");
  });
});

describe("shouldApplyPoll", () => {
  it("applies only the newest poll that no extend or close overlapped", () => {
    expect(shouldApplyPoll({ pollId: 3, latestPollId: 3, epochAtStart: 0, epochNow: 0 })).toBe(true);
    // A newer poll has started: the older result arriving late is dropped.
    expect(shouldApplyPoll({ pollId: 2, latestPollId: 3, epochAtStart: 0, epochNow: 0 })).toBe(false);
    // Started before the extension finished: it may carry the old end time.
    expect(shouldApplyPoll({ pollId: 3, latestPollId: 3, epochAtStart: 0, epochNow: 1 })).toBe(false);
  });
});

describe("distanceText", () => {
  it("uses metres, then kilometres, and says so when there is no position", () => {
    expect(distanceText(35)).toBe("35 m");
    expect(distanceText(820.4)).toBe("820 m");
    expect(distanceText(1250)).toBe("1,3 km");
    expect(distanceText(null)).toBe("không có vị trí");
    expect(distanceText(undefined)).toBe("không có vị trí");
  });
  it("labels a list row with cách only when there is a distance", () => {
    expect(distanceLabel(35)).toBe("cách 35 m");
    expect(distanceLabel(null)).toBe("không có vị trí");
  });
});

const member = (id: string, over: Partial<PlanMember> = {}): PlanMember => ({
  id, employeeId: `e-${id}`, code: null, name: id, phoneNumber: null, state: "Accepted", invitedAt: "", deadline: null, respondedAt: null, reason: null, confirmedBy: null,
  hasAccount: true, assignmentId: `a-${id}`, rowVersion: "", ...over,
});

describe("pendingMembers", () => {
  const plan = { members: [member("1"), member("2"), member("3", { checkInAt: "2026-12-02T06:10:00+07:00" }), member("4", { state: "Declined" }), member("5", { assignmentId: null })] };
  it("lists confirmed people who neither scanned nor have a time for this action", () => {
    expect(pendingMembers(plan, [{ employeeId: "e-1" }], "CheckIn").map((m) => m.id)).toEqual(["2"]);
  });
  it("looks at the check-out time for a check-out session", () => {
    expect(pendingMembers(plan, [], "CheckOut").map((m) => m.id)).toEqual(["1", "2", "3"]);
  });
  it("tells who was refused", () => {
    expect(wasRefused([{ employeeId: "e-2" }], "e-2")).toBe(true);
    expect(wasRefused([], "e-2")).toBe(false);
  });
});

describe("canOpenSession", () => {
  const plan = (status: WorkDayPlan["status"], day: string, can = true) => ({ status, workDate: day, allowed: { canTakeAttendance: can } as WorkDayPlan["allowed"] });
  it("needs a locked or running plan, today, and the right to take attendance", () => {
    expect(canOpenSession(plan("Locked", "2026-12-02"), "2026-12-02")).toBe(true);
    expect(canOpenSession(plan("InProgress", "2026-12-02"), "2026-12-02")).toBe(true);
    expect(canOpenSession(plan("Ready", "2026-12-02"), "2026-12-02")).toBe(false);
    expect(canOpenSession(plan("Locked", "2026-12-03"), "2026-12-02")).toBe(false);
    expect(canOpenSession(plan("Locked", "2026-12-02", false), "2026-12-02")).toBe(false);
  });
});

describe("isEndedSession", () => {
  it("is true only for a session that ran out but was never closed, so Mo ma opens a new one", () => {
    expect(isEndedSession(session({ isOpen: false }))).toBe(true);
    expect(isEndedSession(session())).toBe(false);
    expect(isEndedSession(session({ isOpen: false, closedAt: new Date(T0).toISOString() }))).toBe(false);
  });
});

describe("codeDeadline", () => {
  const code = (issuedAt: number) => ({ expiresAt: new Date(issuedAt + 30_000).toISOString(), lifetimeSeconds: 30 });

  it("is 30 s after the phone received the code, whatever the phone clock reads", () => {
    // Phone 2 minutes slow: it reads T0 - 120 s when the server issues the code, and receives it a second later.
    const offset = serverOffsetMs(code(T0), T0 - 119_000);
    expect(codeDeadline(code(T0), offset, T0 - 119_000)).toBe(T0 - 119_000 + 30_000);
  });

  it("never outlives the lifetime counted from receipt, and never shows a code past its expiry plus grace by server time", () => {
    const received = T0 + 4_000;
    const deadline = codeDeadline(code(T0), 0, received);
    expect(deadline).toBeLessThanOrEqual(received + 30_000);
    // Server expiry + 15 s grace is the latest a scan is accepted; the deadline is always before it.
    expect(deadline).toBeLessThan(T0 + 30_000 + 15_000);
  });

  it("falls back to the lifetime when the expiry cannot be read", () => {
    expect(codeDeadline({ expiresAt: "garbage", lifetimeSeconds: 30 }, 0, T0)).toBe(T0 + 30_000);
  });
});

describe("clampPollMs", () => {
  it("never polls faster than every 3 seconds", () => {
    expect(clampPollMs(500)).toBe(MIN_POLL_MS);
    expect(clampPollMs(0)).toBe(MIN_POLL_MS);
    expect(clampPollMs(8000)).toBe(8000);
    expect(clampPollMs(POLL_MS)).toBe(POLL_MS);
    expect(MIN_POLL_MS).toBe(3000);
  });
});
