import type { RaftProgress, SeedingLaneView, SeedingList, SeedingRecordView } from "@/features/farming/models/Seeding";
import { describe, expect, it } from "vitest";

import { harvestLimits, lanePercentRefusal, lanePercentsError, lanePercentsJson, seedingLimits, unknownShares } from "@/features/farming/utils/lanePercents";
import { freshSeedingList, seedingChoices } from "@/features/farming/utils/seedingLanes";
import { ApiError } from "@/services/errors";

const lane = (laneNumber: number, patch: Partial<SeedingLaneView> = {}): SeedingLaneView => ({
  id: `l${laneNumber}`, laneNumber, statusId: 2001, status: "In Use", state: "NotSeeded", canSeed: true, isDamaged: false, isOutOfService: false, reasonCode: null,
  seededPercent: 0, harvestedPercent: null, remainingPercent: 100, ...patch,
});

describe("lane percents typed on a seeding or a harvest", () => {
  it("asks for every lane and accepts a comma decimal up to what is left", () => {
    expect(lanePercentsError([1, 2], { 1: "60", 2: "" }, { 1: 100, 2: 100 }, "thả")).toBe("Nhập % luống đạt của luống 2.");
    expect(lanePercentsError([3], {}, {}, "thu")).toContain("luống 3");
    expect(lanePercentsError([1], { 1: "40,5" }, { 1: 40.5 }, "thả")).toBe("");
    expect(lanePercentsError([1], { 1: "40,51" }, { 1: 40.5 }, "thả")).toBe("Luống 1 chỉ còn 40,5% có thể thả.");
  });

  it("refuses zero, more than 100 and more than two decimals", () => {
    for (const text of ["0", "100,5", "12,345", "abc"]) expect(lanePercentsError([1], { 1: text }, {}, "thu")).toContain("lớn hơn 0, tối đa 100");
  });

  it("sends one JSON object of the lanes named, with dot decimals", () => {
    expect(lanePercentsJson([1, 3], { 1: "60", 2: "10", 3: "33,33" })).toBe('{"1":60,"3":33.33}');
  });

  it("lets a correction take back its own share", () => {
    const record = { lanePercents: [{ laneNumber: 1, percent: 30 }] } as SeedingRecordView;
    expect(seedingLimits([lane(1, { remainingPercent: 20 }), lane(2, { remainingPercent: 70 })], record)).toEqual({ 1: 50, 2: 70 });
    expect(seedingLimits([lane(1, { remainingPercent: 20 })], null)).toEqual({ 1: 20 });
  });

  it("leaves the lanes of an old session with no share unchecked", () => {
    const record = { laneNumbers: [1, 2], lanePercents: [{ laneNumber: 1, percent: 40 }] } as SeedingRecordView;
    expect(unknownShares(record)).toEqual([2]);
    expect(seedingLimits([lane(1, { remainingPercent: 10 }), lane(2, { remainingPercent: 0 })], record)).toEqual({ 1: 50 });
    expect(unknownShares(null)).toEqual([]);
  });

  it("counts an unknown harvest as nothing harvested", () => {
    expect(harvestLimits([{ laneNumber: 1, harvestedPercent: null }, { laneNumber: 2, harvestedPercent: 62.5 }])).toEqual({ 1: 100, 2: 37.5 });
  });

  it("reads the server refusal on LanePercent", () => {
    const refused = new ApiError(400, "MSG01", "x", { field: "LanePercent", laneNumber: 2, remainingPercent: 12.5, hint: "Làn 2 còn 12.5% có thể thả thêm." });
    expect(lanePercentRefusal(refused)).toContain("Luống 2");
    expect(lanePercentRefusal(new ApiError(400, "MSG01", "x", { field: "Quantity" }))).toBeNull();
  });
});

describe("the lanes a seeding session may pick", () => {
  const list = (lanes: SeedingLaneView[], seedable: number[] | null) => ({ lanes, seedableLaneNumbers: seedable }) as SeedingList;

  it("follows seedableLaneNumbers and keeps the lanes of the session being corrected", () => {
    const lanes = [lane(1), lane(2, { remainingPercent: 0, seededPercent: 100 }), lane(3, { isDamaged: true, canSeed: false })];
    expect(seedingChoices(list(lanes, [1]))).toEqual([1]);
    expect(seedingChoices(list(lanes, [1]), [2])).toEqual([1, 2]);
  });

  it("falls back to canSeed and what is left when the server sends no list", () => {
    const lanes = [lane(1), lane(2, { remainingPercent: 0 }), lane(3, { canSeed: false })];
    expect(seedingChoices(list(lanes, null))).toEqual([1]);
  });

  it("offers every usable lane of a raft with no open cycle", () => {
    const progress: RaftProgress = {
      raftId: "r1", raftCode: "B01", date: "2026-12-09", cycle: null, notSeededLanes: [1, 2, 3],
      lanes: [
        { id: "l1", laneNumber: 1, statusId: 2001, status: "In Use", state: "NotSeeded", isDamaged: false, isOutOfService: false, reasonCode: null, seededPercent: 0, harvestedPercent: null },
        { id: "l2", laneNumber: 2, statusId: 2001, status: "In Use", state: "NotSeeded", isDamaged: true, isOutOfService: false, reasonCode: "LaneDamaged", seededPercent: 0, harvestedPercent: null },
        { id: "l3", laneNumber: 3, statusId: 2001, status: "In Use", state: "NotSeeded", isDamaged: false, isOutOfService: false, reasonCode: null, seededPercent: 0, harvestedPercent: null },
      ],
    };
    const fresh = freshSeedingList(progress);
    expect(fresh.cycleId).toBe("");
    expect(fresh.laneCount).toBe(3);
    expect(seedingChoices(fresh)).toEqual([1, 3]);
    expect(fresh.lanes[0].remainingPercent).toBe(100);
  });
});
