import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CycleDraft, CycleView } from "@/features/farming/models/Cycle";
import { cycleDraftError, editCycle, startCycle } from "@/features/farming/services/cultivationService";

const send = vi.hoisted(() => vi.fn(async (...args: unknown[]) => args));
vi.mock("@/services/httpClient", () => ({ api: send }));

const draft: CycleDraft = { productId: "", startDate: "2026-12-01", targetYieldKg: "", note: "", photos: [] };
const oldCycle = { id: "c1", productId: null, nurseryBatchId: null, expectedSeedQuantity: 1200, rowVersion: "v1" } as CycleView;
const kindCycle = { ...oldCycle, productId: "p1", expectedSeedQuantity: null } as CycleView;

beforeEach(() => send.mockClear());
const sent = (call: number) => send.mock.calls[call][1] as { body: object; form: FormData };

describe("editing a cycle", () => {
  it("sends the stored seed estimate back unchanged for an old cycle that has no oyster kind", async () => {
    await editCycle(oldCycle, { ...draft, targetYieldKg: "800" });
    expect(send).toHaveBeenCalledWith("/api/cultivation-cycles/c1", { method: "PUT", body: { startDate: "2026-12-01", expectedSeedQuantity: 1200, targetYieldKg: 800, rowVersion: "v1" } });
  });

  it("keeps an empty stored estimate empty and sends no estimate for a cycle that has a kind", async () => {
    await editCycle({ ...oldCycle, expectedSeedQuantity: null }, draft);
    expect(send.mock.calls[0]).toMatchObject(["/api/cultivation-cycles/c1", { body: { expectedSeedQuantity: null, targetYieldKg: null } }]);
    send.mockClear();
    await editCycle(kindCycle, { ...draft, productId: "p1", targetYieldKg: "500" });
    expect(sent(0).body).not.toHaveProperty("expectedSeedQuantity");
  });
});

describe("starting a cycle", () => {
  it("no longer sends a planned seed quantity", async () => {
    await startCycle("r1", { ...draft, productId: "p1", targetYieldKg: "800" });
    const form = sent(0).form;
    expect(form.get("productId")).toBe("p1");
    expect(form.get("targetYieldKg")).toBe("800");
    expect(form.has("expectedSeedQuantity")).toBe(false);
  });
});

describe("the cycle form check", () => {
  it("asks for a kind and a target when a cycle starts, and nothing about seed pieces", () => {
    expect(cycleDraftError(draft, null)).toBe("Chọn loại hàu mà bè sẽ nuôi.");
    expect(cycleDraftError({ ...draft, productId: "p1" }, null)).toBe("Nhập sản lượng mục tiêu (kg) lớn hơn 0.");
    expect(cycleDraftError({ ...draft, productId: "p1", targetYieldKg: "800" }, null)).toBe("");
  });

  it("lets an old cycle without a kind leave the target empty", () => {
    expect(cycleDraftError(draft, oldCycle)).toBe("");
  });
});
