import { describe, expect, it } from "vitest";

import { plannedCagesHint } from "@/features/farming/utils/plannedCages";

describe("plannedCagesHint", () => {
  it("rounds a fractional plan to whole cages", () => {
    expect(plannedCagesHint(18.4)).toBe(18);
    expect(plannedCagesHint(18.5)).toBe(19);
  });

  it("gives no hint for nothing or less than half a cage", () => {
    expect(plannedCagesHint(null)).toBeNull();
    expect(plannedCagesHint(0.4)).toBeNull();
    expect(plannedCagesHint(0)).toBeNull();
  });

  it("keeps a plan of at least one cage", () => {
    expect(plannedCagesHint(0.6)).toBe(1);
  });
});
