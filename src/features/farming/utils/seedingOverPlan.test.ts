import { beforeEach, describe, expect, it, vi } from "vitest";

import type { SeedingDraft, SeedingRecordView } from "@/features/farming/models/Seeding";
import { correctSeeding, recordSeeding } from "@/features/farming/services/cultivationService";
import { overPlanText, seedingOverPlanOf } from "@/features/farming/utils/seedingOverPlan";
import { ApiError } from "@/services/errors";

const send = vi.hoisted(() => vi.fn(async (...args: unknown[]) => args));
vi.mock("@/services/httpClient", () => ({ api: send }));

const draft: SeedingDraft = { seedingDate: "2026-12-20", seedLotId: "s1", laneNumbers: [1], quantity: "1.300", percents: { 1: "100" }, photos: [] };
const record = { id: "r1", rowVersion: "v1" } as SeedingRecordView;
const form = () => (send.mock.calls[0][1] as { form: FormData }).form;

beforeEach(() => send.mockClear());

describe("a seeding above the planned seed of the cycle", () => {
  it("reads the question of the server, and nothing else", () => {
    const question = new ApiError(409, "MSG-GEN-04", "", { confirmFlag: "confirmOverPlan", plannedSeedQuantity: 1000, totalQuantity: 1300 });
    expect(seedingOverPlanOf(question)).toEqual({ planned: 1000, total: 1300 });
    expect(seedingOverPlanOf(new ApiError(409, "MSG-GEN-04", "", { confirmFlag: "confirmEmpty" }))).toBeNull();
    expect(seedingOverPlanOf(new ApiError(400, "MSG-GEN-01", "", { field: "Quantity" }))).toBeNull();
    expect(seedingOverPlanOf(new Error("x"))).toBeNull();
  });

  it("shows both quantities when the server sends them", () => {
    expect(overPlanText({ planned: 1000, total: 1300 })).toContain("1.300 giống, vượt lượng dự kiến 1.000");
    expect(overPlanText({ planned: null, total: null })).toContain("vượt lượng giống dự kiến");
  });

  it("sends the confirmation and the reason only after the user agreed", async () => {
    await recordSeeding("raft", draft, "plan");
    expect(form().has("confirmOverPlan")).toBe(false);
    expect(form().has("overPlanReason")).toBe(false);
    send.mockClear();
    await recordSeeding("raft", draft, "plan", " Giống dày ");
    expect(form().get("confirmOverPlan")).toBe("true");
    expect(form().get("overPlanReason")).toBe("Giống dày");
  });

  it("keeps the reason of a correction apart from the reason to go over the plan", async () => {
    await correctSeeding(record, draft, "Đếm lại", "Giống dày");
    expect(form().get("reason")).toBe("Đếm lại");
    expect(form().get("overPlanReason")).toBe("Giống dày");
  });
});
