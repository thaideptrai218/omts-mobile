import type { HarvestPlan, HarvestPlanLine, HarvestPlanLineDraft, HarvestPlanListItem, HarvestPlanOrder } from "@/features/farming/models/HarvestPlan";
import { describe, expect, it } from "vitest";

import { addToTripBody, lineNeedsLock, plannedWith, tripChanges, tripChoices, tripError, tripNote, tripOpenLines } from "@/features/farming/utils/harvestTrip";

const oyster = { id: "p1", code: "HAU", name: "Hàu", sizeMinCm: null, sizeMaxCm: null };
const line = (id: string, patch: Partial<HarvestPlanLine> = {}): HarvestPlanLine => ({
  id, lineNumber: 1, raftId: `raft-${id}`, raftCode: id.toUpperCase(), zone: { id: "z1", code: "A", name: "Vùng A" }, expectedProduct: oyster, expectedCageCount: 10, note: null, state: "Open", lot: null,
  lanes: [], canHarvest: true, locked: false, expectedHarvestDate: null, workPlan: null, ...patch,
});
const order = (id: string): HarvestPlanOrder => ({ id, code: `DH-${id}`, statusId: 4401, status: "Draft", customer: null });
const plan = (lines: HarvestPlanLine[], patch: Partial<HarvestPlan> = {}) =>
  ({ id: "k1", code: "KHT000001", plannedAt: "2026-12-04T00:00:00.1234567+00:00", note: "Đi sớm", lines, orders: [order("a")], rowVersion: "v7", ...patch }) as HarvestPlan;
const extra = (patch: Partial<HarvestPlanLineDraft> = {}): HarvestPlanLineDraft => ({ key: "k", raftId: "raft-new", cages: "5", people: "2", responsible: "", typed: true, ...patch });

const locked = line("b1", { locked: true, state: "Harvested", expectedCageCount: 8, note: "Luống ngoài" });
const open = line("b2", { lineNumber: 2 });

describe("the trips an order can join", () => {
  const trip = (id: string, plannedAt: string, orders: HarvestPlanOrder[] = [order("a")]) => ({ id, plannedAt, orders }) as HarvestPlanListItem;

  it("leaves out the trip that already serves the order and puts the nearest to its pickup first", () => {
    const plans = [trip("far", "2026-12-20T00:00:00Z"), trip("same", "2026-12-05T00:00:00Z"), trip("mine", "2026-12-04T00:00:00Z", [order("b")]), trip("near", "2026-12-03T00:00:00Z")];
    expect(tripChoices(plans, ["b"], "2026-12-04T22:00:00Z").map((p) => p.id)).toEqual(["same", "near", "far"]);
    expect(tripChoices(plans, ["b"], null).map((p) => p.id)).toEqual(["far", "same", "near"]);
  });
});

describe("the rafts of a trip that can take more cages", () => {
  it("takes the lines without a lot that farm what the order needs", () => {
    const other = line("b3", { expectedProduct: { ...oyster, id: "p2" } });
    const unknown = line("b4", { expectedProduct: null });
    expect(tripOpenLines(plan([locked, open, other, unknown]), ["p1"]).map((l) => l.id)).toEqual(["b2"]);
    expect(tripOpenLines(plan([locked, open, other, unknown]), []).map((l) => l.id)).toEqual(["b2", "b3", "b4"]);
  });

  it("leaves out a raft whose crew is done or cancelled", () => {
    const crew = (id: string, status: string) =>
      line(id, { workPlan: { id: "w", code: "KNL1", status, requiredPeople: 2, present: 2, missing: 0, full: true, responsible: null } });
    const lines = [crew("b5", "Completed"), crew("b6", "Cancelled"), crew("b7", "InProgress"), crew("b8", "Locked")];
    expect(tripOpenLines(plan(lines), ["p1"]).map((l) => l.id)).toEqual(["b7", "b8"]);
  });

  it("adds to the cages expected, or takes the total typed when the raft has none", () => {
    expect(plannedWith(open, "5")).toBe(15);
    expect(plannedWith(line("x", { expectedCageCount: 10.2 }), "0,1")).toBe(10.3);
    expect(plannedWith(open, "")).toBe(10);
    expect(plannedWith(line("x", { expectedCageCount: null }), "12")).toBe(12);
    expect(plannedWith(line("x", { expectedCageCount: null }), undefined)).toBeNull();
  });
});

describe("the form", () => {
  it("needs an order, and lets one join without more cages: the plan may have some to spare", () => {
    expect(tripError(plan([open]), [], [open], {}, [])).toContain("ít nhất một đơn");
    expect(tripError(plan([open]), ["b"], [open], {}, [])).toBe("");
    expect(tripError(plan([open]), ["b"], [open], { b2: "5" }, [])).toBe("");
    expect(tripError(plan([]), ["b"], [], {}, [extra()])).toBe("");
  });

  it("stops at the orders a plan can hold", () => {
    const full = plan([open], { orders: Array.from({ length: 19 }, (_, i) => order(`o${i}`)) });
    expect(tripError(full, ["b"], [open], {}, [])).toBe("");
    expect(tripError(full, ["b", "c"], [open], {}, [])).toContain("tối đa 20 đơn");
  });

  it("names the raft with a wrong number", () => {
    const error = (text: string) => tripError(plan([open]), ["b"], [open], { b2: text }, []);
    expect(error("0")).toContain("Bè B2");
    expect(error("1,234")).toContain("Bè B2");
    expect(error("100000")).toContain("quá lớn");
    expect(tripError(plan([]), ["b"], [], {}, [extra({ raftId: "" })])).toBe("Bè thêm 1: chọn bè.");
    expect(tripError(plan([]), ["b"], [], {}, [extra({ people: "0" })])).toContain("Bè thêm 1: số người");
  });

  it("says what will change", () => {
    expect(tripChanges([open, line("b7", { expectedCageCount: null }), line("b8")], { b2: "5", b7: "12" }, [extra()], () => "B9")).toEqual([
      "Bè B2: 10 lên 15 lồng", "Bè B7: dự kiến 12 lồng", "Thêm bè B9: 5 lồng",
    ]);
  });

  it("writes the added cages in the note of the raft, and keeps a note that has no room", () => {
    expect(tripNote(null, "5", "DH-b")).toBe("Gắn thêm đơn DH-b: thêm 5 lồng");
    expect(tripNote("Luống ngoài", "", "DH-b")).toBe("Luống ngoài. Gắn thêm đơn DH-b");
    const long = "x".repeat(490);
    expect(tripNote(long, "5", "DH-b")).toBe(long);
  });
});

describe("the body that joins the order to the trip", () => {
  const body = addToTripBody(plan([open, locked]), [order("b")], [open], { b2: "5", b1: "9" }, [extra({ responsible: "acc-1" })]);

  it("sends back the code, the note, the version and the exact planned time, and adds the order to the ones there", () => {
    expect(body).toMatchObject({ code: "KHT000001", note: "Đi sớm", rowVersion: "v7", plannedAt: "2026-12-04T00:00:00.1234567+00:00", salesOrderIds: ["a", "b"] });
  });

  it("sends every line in order, a locked one exactly as it was even when cages were typed for it", () => {
    expect(body.lines).toHaveLength(3);
    expect(body.lines[0]).toEqual({ id: "b1", raftId: "raft-b1", laneNumbers: [], expectedCageCount: 8, note: "Luống ngoài", requiredPeople: null, responsibleAccountId: null });
  });

  it("raises the open line and adds the new raft", () => {
    expect(body.lines[1]).toEqual({
      id: "b2", raftId: "raft-b2", laneNumbers: [], expectedCageCount: 15, note: "Gắn thêm đơn DH-b: thêm 5 lồng", requiredPeople: null, responsibleAccountId: null,
    });
    expect(body.lines[2]).toEqual({ raftId: "raft-new", laneNumbers: [], expectedCageCount: 5, note: "Gắn thêm đơn DH-b: thêm 5 lồng", requiredPeople: 2, responsibleAccountId: "acc-1" });
  });

  it("joins several orders at once, each once", () => {
    const two = addToTripBody(plan([open]), [order("b"), order("c"), order("a")], [open], { b2: "3" }, []);
    expect(two.salesOrderIds).toEqual(["a", "b", "c"]);
    expect(two.lines[0].note).toBe("Gắn thêm đơn DH-b, DH-c, DH-a: thêm 3 lồng");
  });

  it("only adds the order when no cages are typed", () => {
    expect(addToTripBody(plan([open]), [order("b")], [open], { b2: "" }, []).lines).toEqual([
      { id: "b2", raftId: "raft-b2", laneNumbers: [], expectedCageCount: 10, note: null, requiredPeople: null, responsibleAccountId: null },
    ]);
  });

  it("does not call a total the added cages in the note of a raft that had no number", () => {
    const blank = line("b7", { expectedCageCount: null });
    expect(addToTripBody(plan([blank]), [order("b")], [blank], { b7: "12" }, []).lines[0]).toMatchObject({ expectedCageCount: 12, note: "Gắn thêm đơn DH-b" });
  });
});

describe("a line added to a confirmed trip", () => {
  const work = (status: string) => ({ id: "w", code: "KNL1", status, requiredPeople: 2, present: 0, missing: 2, full: false, responsible: null });

  it("needs its crew locked before the harvest is recorded", () => {
    expect(lineNeedsLock(line("x", { workPlan: work("Staffing") }))).toBe(true);
    expect(lineNeedsLock(line("x", { workPlan: work("Ready") }))).toBe(true);
    expect(lineNeedsLock(line("x", { workPlan: work("Locked") }))).toBe(false);
    expect(lineNeedsLock(line("x", { workPlan: work("Staffing"), state: "Harvested" }))).toBe(false);
    expect(lineNeedsLock(line("x"))).toBe(false);
  });
});
