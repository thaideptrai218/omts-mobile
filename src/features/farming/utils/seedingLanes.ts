import type { RaftProgress, SeedingLaneView, SeedingList, SeedingRecordView } from "@/features/farming/models/Seeding";
import { percentText } from "@/features/farming/utils/lanePercents";

/** Mã trạng thái luống đã gỡ khỏi bè. */
const LANE_REMOVED = 2002;

/** Luống thả được nếu còn phần trống: đang dùng, không hỏng, không ngừng hoạt động. */
const usable = (lane: Pick<SeedingLaneView, "statusId" | "isDamaged" | "isOutOfService">) =>
  lane.statusId !== LANE_REMOVED && !lane.isDamaged && !lane.isOutOfService;

/**
 * Các luống phiếu thả giống chọn được, theo số luống tăng dần. Luống của chính phiên đang sửa luôn chọn được; luống khác theo `seedableLaneNumbers` của
 * máy chủ (thả được và chưa đủ 100%), máy chủ cũ không gửi thì theo `canSeed` và phần còn lại lớn hơn 0.
 */
export function seedingChoices(list: SeedingList, own: number[] = []): number[] {
  return list.lanes
    .filter((lane) => own.includes(lane.laneNumber)
      || (list.seedableLaneNumbers ? list.seedableLaneNumbers.includes(lane.laneNumber) : lane.canSeed && lane.remainingPercent > 0))
    .map((lane) => lane.laneNumber)
    .sort((a, b) => a - b);
}

/**
 * Màn Thả giống của bè chưa có chu kỳ đang mở: chưa có phiên nào, mọi luống còn trống; luống đang dùng, không hỏng, không ngừng thì chọn được. Chu kỳ chưa có
 * nên không có mã hay phiên bản; lần lưu phiên đầu tiên từ kế hoạch có đợt ươm nguồn sẽ mở chu kỳ.
 */
export function freshSeedingList(progress: RaftProgress): SeedingList {
  const lanes: SeedingLaneView[] = progress.lanes.map((lane) => ({
    ...lane,
    canSeed: usable(lane),
    remainingPercent: Math.max(0, 100 - lane.seededPercent),
  }));
  return {
    cycleId: "",
    raftId: progress.raftId,
    raftCode: progress.raftCode,
    seedingCompletedOn: null,
    laneCount: lanes.filter((lane) => lane.statusId !== LANE_REMOVED).length,
    seededCount: 0,
    notSeededLanes: progress.notSeededLanes,
    canRecord: true,
    canMarkComplete: false,
    lanes,
    records: [],
    lots: [],
    cycleRowVersion: "",
    seedableLaneNumbers: lanes.filter((lane) => lane.canSeed && lane.remainingPercent > 0).map((lane) => lane.laneNumber),
    nurseryBatchId: null,
    nurseryCode: null,
    nurseryRemaining: null,
    productName: null,
  };
}

export const lanesText = (lanes: number[]) => (lanes.length ? `luống ${lanes.join(", ")}` : "không còn luống nào");

/** "luống 1 (60%), 2 (100%)": các luống của phiên kèm phần mỗi luống, phiên cũ chưa có phần trăm thì chỉ số luống. */
export function recordLanesText(record: SeedingRecordView): string {
  const shares = new Map((record.lanePercents ?? []).map((p) => [p.laneNumber, p.percent]));
  if (!record.laneNumbers.length) return lanesText([]);
  return `luống ${record.laneNumbers.map((n) => (shares.has(n) ? `${n} (${percentText(shares.get(n)!)}%)` : String(n))).join(", ")}`;
}
