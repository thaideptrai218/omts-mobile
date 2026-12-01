import type { MyWorkDayInvitation } from "@/features/workforce/models/WorkDayInvitation";
import { describe, expect, it } from "vitest";

import {
  ANSWER_RETRY, answeredText, deadlineKey, dueForReload, invitationErrorText, invitationRank, invitationView, isAnswerable, msLeft, needsTicker,
  NO_EMPLOYEE_PROFILE, pendingCount, remainingText,
} from "@/features/workforce/utils/invitationText";
import { ApiError } from "@/services/errors";

const NOW = Date.parse("2026-12-02T06:00:00+07:00");
const minutes = (n: number) => new Date(NOW + n * 60000).toISOString();

const row = (over: Partial<MyWorkDayInvitation> = {}): MyWorkDayInvitation => ({
  planId: "p1",
  planCode: "KNL000001",
  kind: "Harvest",
  jobType: null,
  planStatus: "Staffing",
  workDate: "2026-12-02",
  startsAt: minutes(60),
  expectedEndAt: minutes(300),
  zone: { id: "z1", code: "Z1", name: "Vân Đồn" },
  raft: { id: "r1", code: "B01" },
  responsible: { id: "a1", name: "Lan" },
  note: null,
  state: "Invited",
  invitedAt: minutes(-5),
  deadline: minutes(12),
  respondedAt: null,
  reason: null,
  canAnswer: true,
  ...over,
});

describe("remainingText", () => {
  it("rounds up so the last seconds never read as zero minutes", () => {
    expect(remainingText(45_000)).toBe("45 giây");
    expect(remainingText(61_000)).toBe("2 phút");
    expect(remainingText(12 * 60_000)).toBe("12 phút");
    expect(remainingText(65 * 60_000)).toBe("1 giờ 5 phút");
    expect(remainingText(120 * 60_000)).toBe("2 giờ");
    expect(remainingText(-5)).toBe("0 giây");
  });
});

describe("isAnswerable", () => {
  it("follows canAnswer while the deadline is in the future", () => {
    expect(isAnswerable(row(), NOW)).toBe(true);
    expect(isAnswerable(row({ canAnswer: false }), NOW)).toBe(false);
  });

  it("locks the buttons locally once the deadline passes, even if the list still says canAnswer", () => {
    expect(isAnswerable(row({ deadline: minutes(-1) }), NOW)).toBe(false);
    expect(isAnswerable(row({ deadline: minutes(0) }), NOW)).toBe(false);
  });

  it("answers an invitation without a deadline and ignores a deadline it cannot read", () => {
    expect(isAnswerable(row({ deadline: null }), NOW)).toBe(true);
    expect(msLeft({ deadline: "not a date" }, NOW)).toBeNull();
  });

  it("is never answerable for accepted or unsuccessful rows", () => {
    expect(isAnswerable(row({ state: "Accepted" }), NOW)).toBe(false);
    expect(isAnswerable(row({ state: "Unsuccessful" }), NOW)).toBe(false);
  });

  it("lets a declined invitation be answered while it is still open", () => {
    expect(isAnswerable(row({ state: "Declined" }), NOW)).toBe(true);
    expect(isAnswerable(row({ state: "Declined", deadline: minutes(-3) }), NOW)).toBe(false);
  });
});

describe("pendingCount", () => {
  it("counts only invitations still waiting for an answer", () => {
    const rows = [
      row({ planId: "a" }),
      row({ planId: "b", deadline: minutes(-2) }),
      row({ planId: "c", state: "Declined" }),
      row({ planId: "d", state: "Accepted", canAnswer: false }),
      row({ planId: "e", canAnswer: false, planStatus: "Ready" }),
    ];
    expect(pendingCount(rows, NOW)).toBe(1);
  });
});

describe("invitationView", () => {
  it("shows the countdown and both buttons for a pending invitation", () => {
    const view = invitationView(row(), NOW);
    expect(view.label).toEqual({ text: "Chờ bạn trả lời", tone: "warning" });
    expect(view.countdown).toBe("Còn 12 phút để trả lời");
    expect(view).toMatchObject({ canAccept: true, canDecline: true, acceptText: "Nhận việc" });
  });

  it("offers a change of mind on a declined invitation while it is open", () => {
    const view = invitationView(row({ state: "Declined", deadline: minutes(20), reason: "Bận" }), NOW);
    expect(view.label.text).toBe("Đã từ chối · còn hạn 20 phút");
    expect(view).toMatchObject({ canAccept: true, canDecline: false, acceptText: "Đổi ý: Nhận việc", countdown: null });
  });

  it("shows a plain declined label once the change of mind window is over", () => {
    const view = invitationView(row({ state: "Declined", canAnswer: false }), NOW);
    expect(view.label).toEqual({ text: "Bạn đã từ chối", tone: "danger" });
    expect(view.canAccept).toBe(false);
  });

  it.each([
    ["Ready", "Đã đủ người"],
    ["Locked", "Lịch đã chốt"],
    ["Completed", "Kế hoạch đã xong"],
    ["Cancelled", "Kế hoạch đã hủy"],
  ] as const)("names the real reason of an unsuccessful invitation on a %s plan", (planStatus, text) => {
    const view = invitationView(row({ state: "Unsuccessful", canAnswer: false, planStatus }), NOW);
    expect(view.label).toEqual({ text, tone: "neutral" });
    expect(view).toMatchObject({ canAccept: false, canDecline: false });
  });

  it("says the invitation expired when the deadline passed", () => {
    expect(invitationView(row({ state: "Expired", canAnswer: false }), NOW).label.text).toBe("Hết hạn");
    expect(invitationView(row({ deadline: minutes(-1) }), NOW).label.text).toBe("Hết hạn");
    expect(invitationView(row({ state: "Unsuccessful", canAnswer: false, deadline: minutes(-30) }), NOW).label.text).toBe("Hết hạn");
  });

  it("labels a late unsuccessful answer as expired even when the plan is full, but not one the system closed", () => {
    const late = row({ state: "Unsuccessful", canAnswer: false, planStatus: "Ready", deadline: minutes(-10), respondedAt: minutes(-2) });
    expect(invitationView(late, NOW).label.text).toBe("Hết hạn");
    const closedBySystem = row({ state: "Unsuccessful", canAnswer: false, planStatus: "Ready", deadline: minutes(-10), respondedAt: null });
    expect(invitationView(closedBySystem, NOW).label.text).toBe("Đã đủ người");
    const inTime = row({ state: "Unsuccessful", canAnswer: false, planStatus: "Ready", deadline: minutes(10), respondedAt: minutes(-1) });
    expect(invitationView(inTime, NOW).label.text).toBe("Đã đủ người");
  });

  it("lets the server decide once the deadline was reloaded, without a countdown", () => {
    const stale = row({ deadline: minutes(-1) });
    expect(invitationView(stale, NOW).canAccept).toBe(false);
    const view = invitationView(stale, NOW, true);
    expect(view).toMatchObject({ canAccept: true, canDecline: true, countdown: null });
    expect(invitationRank(stale, null, NOW, true)).toBe(1);
  });

  it("keeps the generic label only when nothing explains the failure", () => {
    expect(invitationView(row({ state: "Unsuccessful", canAnswer: false, deadline: minutes(10) }), NOW).label.text).toBe("Không thành công");
  });

  it("shows a cancelled plan as cancelled even if the worker had accepted", () => {
    expect(invitationView(row({ state: "Accepted", canAnswer: false, planStatus: "Cancelled" }), NOW).label.text).toBe("Kế hoạch đã hủy");
    expect(invitationView(row({ state: "Accepted", canAnswer: false, planStatus: "Locked" }), NOW).label).toEqual({ text: "Bạn đã nhận việc", tone: "success" });
  });

  it("tells the worker confirmed on their behalf", () => {
    expect(invitationView(row({ state: "ConfirmedOnBehalf", canAnswer: false }), NOW).label.text).toBe("Đã được xác nhận");
  });
});

describe("dueForReload and needsTicker", () => {
  it("asks for one reload per row whose deadline passed while the server still says canAnswer", () => {
    const due = row({ planId: "due", deadline: minutes(-1) });
    const open = row({ planId: "open" });
    const closed = row({ planId: "closed", deadline: minutes(-1), canAnswer: false });
    expect(dueForReload([due, open, closed], NOW, new Set()).map((r) => r.planId)).toEqual(["due"]);
    expect(dueForReload([due, open, closed], NOW, new Set([deadlineKey(due)]))).toEqual([]);
  });

  it("runs the ticker only while a row is answerable with a deadline ahead", () => {
    expect(needsTicker([row()], NOW, new Set())).toBe(true);
    expect(needsTicker([row({ canAnswer: false }), row({ state: "Accepted" })], NOW, new Set())).toBe(false);
    expect(needsTicker([row({ deadline: minutes(-1) })], NOW, new Set())).toBe(false);
    expect(needsTicker([row({ deadline: null })], NOW, new Set())).toBe(false);
    // Đã tải lại và máy chủ vẫn cho trả lời, hạn đã qua: không còn gì để đếm.
    const stale = row({ deadline: minutes(-1) });
    expect(needsTicker([stale], NOW, new Set([deadlineKey(stale)]))).toBe(false);
  });
});

describe("answeredText", () => {
  it("reports what the server saved, including an unsuccessful answer with its reason", () => {
    expect(answeredText(row({ state: "Accepted" }), NOW)).toContain("Đã nhận việc kế hoạch KNL000001");
    expect(answeredText(row({ state: "Declined" }), NOW)).toContain("đổi ý");
    expect(answeredText(row({ state: "Unsuccessful", canAnswer: false, planStatus: "Ready" }), NOW)).toBe("Chưa nhận được việc kế hoạch KNL000001: đã đủ người.");
    expect(answeredText(row({ state: "Unsuccessful", canAnswer: false, planStatus: "Completed" }), NOW)).toBe("Chưa nhận được việc kế hoạch KNL000001: kế hoạch đã xong.");
  });
});

describe("invitationRank", () => {
  it("puts the notified plan first, then pending, then declined that can still change, then the rest", () => {
    const pending = row({ planId: "pending" });
    const declined = row({ planId: "declined", state: "Declined" });
    const ended = row({ planId: "ended", state: "Unsuccessful", canAnswer: false });
    const focused = row({ planId: "focus", state: "Unsuccessful", canAnswer: false });
    const order = [ended, declined, pending, focused].sort((a, b) => invitationRank(a, "focus", NOW) - invitationRank(b, "focus", NOW));
    expect(order.map((r) => r.planId)).toEqual(["focus", "pending", "declined", "ended"]);
  });
});

describe("invitationErrorText", () => {
  it("explains a 403 as a missing employee profile", () => {
    expect(invitationErrorText(new ApiError(403, "MSG02", "Forbidden"))).toBe(NO_EMPLOYEE_PROFILE);
  });

  it("gives a worker a retry sentence for MSG06", () => {
    expect(invitationErrorText(new ApiError(409, "MSG06", "Concurrency"))).toBe(ANSWER_RETRY);
  });

  it("falls back to the shared error text", () => {
    expect(invitationErrorText(new ApiError(409, "MSG61", "x", { reasonCode: "NOT_PENDING" }))).toContain("Bạn đã nhận việc này");
  });
});
