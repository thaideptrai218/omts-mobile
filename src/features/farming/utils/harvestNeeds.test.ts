import type { CageRow, HarvestPlan, HarvestPlanDraftProduct, HarvestPlanLine, HarvestPlanOrderDraft } from "@/features/farming/models/HarvestPlan";
import { describe, expect, it } from "vitest";

import { attachRefusal, gapLabel, gapText, mergeNeeds, needText, planProvided, shortages, suggestedCages } from "@/features/farming/utils/harvestNeeds";

const product = (productId: string, cages: number | null, quantity = 250): HarvestPlanDraftProduct => ({
  productId, productCode: productId, productName: productId === "p1" ? "Hàu sữa" : "Hàu đá", unitName: "kg", quantity, expectedCageCount: cages,
});
const draft = (code: string, ...products: HarvestPlanDraftProduct[]): HarvestPlanOrderDraft => ({
  salesOrder: { id: code, code, statusId: 4401, status: "Draft", customer: null }, plannedAt: null, products,
});
const line = (patch: Partial<HarvestPlanLine>): HarvestPlanLine => ({
  id: "l", lineNumber: 1, raftId: "r", raftCode: "B01", zone: { id: "z", code: "A", name: "A" }, expectedProduct: { id: "p1", code: "", name: "Hàu sữa", sizeMinCm: null, sizeMaxCm: null },
  expectedCageCount: 10, note: null, state: "Open", lot: null, lanes: [], canHarvest: true, locked: false, expectedHarvestDate: null, workPlan: null, ...patch,
});
const harvested = (cageCount: number, expectedCageCount = 8) =>
  line({ id: "h", state: "Harvested", locked: true, expectedCageCount, lot: { id: "lot", lotCode: "L", cageCount, estimatedKg: 0, harvestedAt: "" } });
const plan = (lines: HarvestPlanLine[], patch: Partial<HarvestPlan> = {}) => ({ code: "KHT000001", statusId: 4203, lines, allowedActions: ["Edit"], ...patch }) as HarvestPlan;

describe("the cages the orders of a plan need", () => {
  it("adds the orders up by product", () => {
    const needs = mergeNeeds([draft("A", product("p1", 10)), draft("C", product("p1", 5), product("p2", 2))]);
    expect(needs.map((n) => [n.productId, n.cages])).toEqual([["p1", 15], ["p2", 2]]);
    expect(needText(needs[0])).toBe("Hàu sữa 15 lồng");
  });

  it("does not invent a total when one order cannot be turned into cages", () => {
    const [need] = mergeNeeds([draft("A", product("p1", 10, 500)), draft("C", product("p1", null, 250))]);
    expect(need.cages).toBeNull();
    expect(needText(need)).toBe("Hàu sữa 500 kg + 250 kg");
  });

  it("adds two lines of one product in one order", () => {
    expect(mergeNeeds([draft("A", product("p1", 0.1), product("p1", 0.2))])[0].cages).toBe(0.3);
  });
});

describe("what a plan provides", () => {
  it("counts a raft with its lot by the real cages of the lot, an open raft by the cages expected and a skipped raft not at all", () => {
    expect(planProvided(plan([harvested(7), line({ expectedCageCount: 4 }), line({ state: "Skipped", locked: true })]), "p1")).toEqual({ harvested: 7, total: 11, unknown: false });
    expect(planProvided(plan([line({ expectedCageCount: null })]), "p1").unknown).toBe(true);
    expect(planProvided(plan([line({})]), "p2")).toEqual({ harvested: 0, total: 0, unknown: false });
  });

  it("is short of the total of the orders only, so a plan with cages to spare needs fewer or none more", () => {
    const orderA = draft("A", product("p1", 10));
    const orderC = draft("C", product("p1", 5));
    const total = mergeNeeds([orderA, orderC]);
    const added = mergeNeeds([orderC]);
    expect(shortages(plan([line({ expectedCageCount: 12 })]), total, added).get("p1")).toBe(3);
    expect(shortages(plan([line({ expectedCageCount: 18 })]), total, added).get("p1")).toBe(-3);
    expect(shortages(plan([harvested(7), line({ expectedCageCount: 4 })]), total, added).get("p1")).toBe(4);
  });

  it("asks for the cages of the new order when the total is not known", () => {
    expect(shortages(plan([line({ expectedCageCount: 12 })]), null, mergeNeeds([draft("C", product("p1", 5))])).get("p1")).toBe(5);
  });

  it("knows no shortage for a raft without a number or a product without cages", () => {
    const need = mergeNeeds([draft("C", product("p1", 5), product("p2", null))]);
    expect(shortages(plan([line({ expectedCageCount: null })]), need, need).size).toBe(0);
  });

  it("says the gap", () => {
    expect([gapText(3), gapText(0), gapText(-2)]).toEqual(["thiếu 3 lồng", "đủ", "dư 2 lồng"]);
    // Phép trừ số lẻ không được thành "thiếu 0 lồng".
    expect(gapLabel(0.3 - 0.1 - 0.2)).toEqual({ text: "Đủ", tone: "success" });
    expect(gapLabel(1.5)).toEqual({ text: "Thiếu 1,5 lồng", tone: "warning" });
  });
});

describe("the suggested cages", () => {
  const row = (key: string, typed: string | null = null, patch: Partial<CageRow> = {}): CageRow => ({ key, productId: "p1", typed, suggest: true, ...patch });

  it("puts what is short on the first raft not typed, rounded up", () => {
    expect(suggestedCages([row("a"), row("b")], new Map([["p1", 4.2]]))).toEqual({ a: "5", b: "" });
  });

  it("moves the rest to the next raft when the person types less, and keeps an emptied field empty", () => {
    expect(suggestedCages([row("a", "6"), row("b")], new Map([["p1", 10]]))).toEqual({ a: "6", b: "4" });
    expect(suggestedCages([row("a", ""), row("b")], new Map([["p1", 10]]))).toEqual({ a: "", b: "10" });
    expect(suggestedCages([row("a"), row("b", "4")], new Map([["p1", 10]]))).toEqual({ a: "6", b: "4" });
  });

  it("suggests nothing when nothing is short, when the product is not known or when the raft takes no suggestion", () => {
    expect(suggestedCages([row("a")], new Map([["p1", -3]]))).toEqual({ a: "" });
    expect(suggestedCages([row("a", null, { productId: null })], new Map([["p1", 3]]))).toEqual({ a: "" });
    expect(suggestedCages([row("a", null, { suggest: false }), row("b")], new Map([["p1", 3]]))).toEqual({ a: "", b: "3" });
  });

  it("keeps the products apart", () => {
    expect(suggestedCages([row("a"), row("b", null, { productId: "p2" })], new Map([["p1", 3], ["p2", 2]]))).toEqual({ a: "3", b: "2" });
  });
});

describe("why an order cannot join a plan", () => {
  const need = mergeNeeds([draft("C", product("p1", 5))]);
  const short = new Map([["p1", 5]]);

  it("joins an open raft, or a raft that can be added", () => {
    expect(attachRefusal(plan([line({})]), need, short, [])).toBe("");
    expect(attachRefusal(plan([harvested(8)]), need, short, ["p1"])).toBe("");
  });

  it("joins a plan with enough cages though no raft can take more", () => {
    expect(attachRefusal(plan([harvested(20)]), need, new Map([["p1", -5]]), [])).toBe("");
  });

  it("says the rafts are harvested, or farm something else", () => {
    expect(attachRefusal(plan([harvested(8)]), need, short, ["p2", null])).toContain("đã ghi lô");
    expect(attachRefusal(plan([line({ expectedProduct: { id: "p2", code: "", name: "Hàu đá", sizeMinCm: null, sizeMaxCm: null } })]), need, short, [])).toContain("không có bè nào nuôi Hàu sữa");
  });

  it("joins when some product of the order can still be harvested", () => {
    const two = mergeNeeds([draft("C", product("p1", 5), product("p2", 2))]);
    expect(attachRefusal(plan([line({})]), two, new Map([["p1", 5], ["p2", 2]]), [])).toBe("");
  });

  it("says a plan is done, cancelled or closed to changes", () => {
    expect(attachRefusal(plan([], { statusId: 4204 }), need, short, ["p1"])).toContain("đã thu xong");
    expect(attachRefusal(plan([], { statusId: 4205 }), need, short, ["p1"])).toContain("đã hủy");
    expect(attachRefusal(plan([line({})], { allowedActions: [] }), need, short, [])).toContain("không sửa được");
  });
});
