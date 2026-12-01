import type { MyWorkDayInvitation } from "@/features/workforce/models/WorkDayInvitation";
import { describe, expect, it } from "vitest";

import { todayJobs } from "@/features/workforce/utils/todayWork";

const row = (over: Partial<MyWorkDayInvitation>): MyWorkDayInvitation => ({
  planId: "p1", planCode: "KNL000001", kind: "Harvest", jobType: null, planStatus: "Locked", workDate: "2026-12-02", startsAt: "2026-12-02T06:00:00+07:00", expectedEndAt: "2026-12-02T11:00:00+07:00",
  zone: { id: "z", code: "Z1", name: "Khu 1" }, raft: { id: "r", code: "B01" }, responsible: { id: "a", name: "A" }, note: null, state: "Accepted", invitedAt: "", deadline: null,
  respondedAt: null, reason: null, canAnswer: false, ...over,
});

describe("todayJobs", () => {
  it("keeps today's accepted plans in start order with place and hours", () => {
    const jobs = todayJobs([
      row({ planId: "late", planCode: "KNL000002", startsAt: "2026-12-02T13:00:00+07:00", expectedEndAt: null, raft: null }),
      row({ planId: "early" }),
    ], "2026-12-02");
    expect(jobs.map((j) => j.planId)).toEqual(["early", "late"]);
    expect(jobs[0]).toMatchObject({ planCode: "KNL000001", place: "bè B01", hours: "06:00 – 11:00" });
    expect(jobs[1].place).toBe("vùng Khu 1");
  });

  it("drops other days, unanswered or declined invitations, and cancelled or finished plans", () => {
    const jobs = todayJobs([
      row({ planId: "other-day", workDate: "2026-12-03" }),
      row({ planId: "invited", state: "Invited" }),
      row({ planId: "declined", state: "Declined" }),
      row({ planId: "cancelled", planStatus: "Cancelled" }),
      row({ planId: "done", planStatus: "Completed" }),
      row({ planId: "on-behalf", state: "ConfirmedOnBehalf", planStatus: "InProgress" }),
    ], "2026-12-02");
    expect(jobs.map((j) => j.planId)).toEqual(["on-behalf"]);
  });

  it("puts a plan without a start time last", () => {
    const jobs = todayJobs([row({ planId: "none", startsAt: null, expectedEndAt: null }), row({ planId: "timed" })], "2026-12-02");
    expect(jobs.map((j) => j.planId)).toEqual(["timed", "none"]);
  });
});
