import type { LaneProgressChange } from "@/features/farming/models/Lane";
import type { CycleView } from "@/features/farming/models/Cycle";
import type { RaftLaneState } from "@/features/farming/models/HarvestPlan";
import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";

/** Thả giống của một chu kỳ (CYCLE-02), theo `SeedingDtos.cs` của backend. */

/** Lô giống của một phiên: lần theo phiếu nhập và nhà cung cấp (BR-FARM-03), không có giá. */
export type SeedLotRef = {
  id: string;
  code: string;
  receiptId: string;
  receiptCode: string;
  receivedDate: string;
  itemId: string | null;
  itemCode: string | null;
  itemName: string | null;
  unit: string;
  supplierId: string;
  supplierName: string;
};

/** Một lô giống chọn được (CYCLE-02.0 bước 3). `id` là dòng phiếu nhập, gửi làm `seedLotId`. */
export type SeedLotOption = SeedLotRef & {
  quantityReceived: number;
  /** Chỉ để xem: thả giống không so với lượng còn của lô. */
  quantitySeeded: number;
  /** Phiếu nhập ghi cho chính bè này. */
  boughtForThisRaft: boolean;
};

export type SeedLotList = { raftId: string; lots: SeedLotOption[]; message: string | null; messageCode: string | null };

export type SeedingRecordView = {
  id: string;
  cycleId: string;
  raftId: string;
  raftCode: string;
  seedingDate: string;
  seedLot: SeedLotRef;
  quantity: number;
  laneNumbers: number[];
  recordedByAccountId: string;
  recordedByName: string | null;
  recordedAt: string;
  /** Sửa hoặc xóa được: chu kỳ đang mở, chưa luống nào vào lô thu hoạch, người ghi hoặc Chủ HTX. */
  canCorrect: boolean;
  rowVersion: string;
  /** Phần mỗi luống phiên này treo (0 đến 100); null với phiên ghi trước khi có phần trăm. */
  lanePercents: SeedingLanePercent[] | null;
  /** Đợt ươm phiên lấy giống: lô giống là lô của đợt, không chọn lô khác được. */
  nurseryBatchId: string | null;
  nurseryCode: string | null;
};

/** Phần của một luống mà một phiên treo giống. */
export type SeedingLanePercent = { laneNumber: number; percent: number };

export type SeedingRecordSaved = {
  record: SeedingRecordView;
  /** Không còn luống nào chưa thả và chưa đánh dấu thả xong: hỏi luôn có đánh dấu không. */
  offerMarkComplete: boolean;
  cycleRowVersion: string;
  message: string;
  messageCode: string;
  /** Phiên ghi trên bè chưa có chu kỳ đang mở: lần lưu này mở chu kỳ theo loại hàu của đợt ươm nguồn. */
  cycleStarted: boolean;
};

/**
 * Một luống trên màn Thả giống. `canSeed`: không hỏng, không ngừng hoạt động. `seededPercent` là phần đã treo giống trong chu kỳ (0 đến 100); một phiên
 * thêm được tối đa `remainingPercent` (100 trừ phần đã treo, chốt 12/11/2026).
 */
export type SeedingLaneView = {
  id: string;
  laneNumber: number;
  statusId: number;
  status: string;
  state: RaftLaneState;
  canSeed: boolean;
  isDamaged: boolean;
  isOutOfService: boolean;
  reasonCode: string | null;
  seededPercent: number;
  harvestedPercent: number | null;
  remainingPercent: number;
};

export type SeedLotTotal = { seedLotId: string; code: string; itemName: string | null; unit: string; quantity: number };

/** Màn Thả giống (SCR-CYCLE-02). */
export type SeedingList = {
  cycleId: string;
  raftId: string;
  raftCode: string;
  seedingCompletedOn: string | null;
  /** Số luống đang dùng. */
  laneCount: number;
  seededCount: number;
  notSeededLanes: number[];
  canRecord: boolean;
  canMarkComplete: boolean;
  lanes: SeedingLaneView[];
  /** Ngày mới nhất trước. */
  records: SeedingRecordView[];
  lots: SeedLotTotal[];
  cycleRowVersion: string;
  /** Các luống phiên mới chọn được: thả được và chưa đủ 100%. Null khi máy chủ không gửi: dùng `canSeed`. */
  seedableLaneNumbers: number[] | null;
  /** Đợt ươm chu kỳ lấy giống: phiên không chọn lô giống, lượng giống tối đa `nurseryRemaining` mảnh còn trong kho ươm. */
  nurseryBatchId: string | null;
  nurseryCode: string | null;
  nurseryRemaining: number | null;
  /** Loại hàu của chu kỳ. */
  productName: string | null;
};

/** Một luống của bè trong ngày (`GET api/rafts/{id}/progress`), chỉ phần màn Thả giống dùng khi bè chưa có chu kỳ đang mở. */
export type RaftProgressLane = {
  id: string;
  laneNumber: number;
  statusId: number;
  status: string;
  state: RaftLaneState;
  isDamaged: boolean;
  isOutOfService: boolean;
  reasonCode: string | null;
  seededPercent: number;
  harvestedPercent: number | null;
  /** Người sửa tay phần trăm gần nhất và các lần sửa, mới nhất trước. */
  lastModifiedByName?: string | null;
  lastModifiedAt?: string | null;
  progressHistory?: LaneProgressChange[];
};

/** Các luống của bè trong một ngày, cùng chu kỳ đang mở ngày đó (null là bè chưa có chu kỳ). */
export type RaftProgress = {
  raftId: string;
  raftCode: string;
  date: string;
  cycle: CycleView | null;
  lanes: RaftProgressLane[];
  notSeededLanes: number[];
  /** Giống đã thả trên từng luống trong chu kỳ. */
  seedLots?: { laneNumber: number; seedLots: { seedLotId: string; code: string; itemName: string | null; dates: string[] }[] }[];
};

/** Dữ liệu màn Thả giống: `cycle` null là bè chưa có chu kỳ đang mở, phiên đầu tiên ghi từ kế hoạch sẽ mở chu kỳ. */
export type SeedingScreen = { list: SeedingList; cycle: CycleView | null; plan: WorkDayPlan | null };

export type SeedingCompletionPreview = {
  cycleId: string;
  raftCode: string;
  laneCount: number;
  seededCount: number;
  notSeededLanes: number[];
  message: string;
  messageCode: string;
  cycleRowVersion: string;
};

/**
 * Đánh dấu thả giống xong (CYCLE-02.1): `confirmEmpty` khi người dùng đã xác nhận dù chưa luống nào có giống; `ownerApproved` và `approvalReason` khi Chủ HTX
 * cho hoàn tất dù còn người trong đội chưa chấm công ra (MSG-LABOR-37).
 */
export type MarkSeedingComplete = { rowVersion: string; confirmEmpty: boolean; ownerApproved: boolean; approvalReason: string | null };

/** Người trong đội của các phiên còn chưa chấm công ra (chi tiết `employees` của MSG-LABOR-37). */
export type OpenAttendanceEmployee = { id: string; code: string | null; name: string; checkedIn: boolean };

/** Phiếu một phiên thả giống: chữ người dùng gõ, đổi sang số khi gửi. */
export type SeedingDraft = {
  seedingDate: string;
  /** Rỗng khi giống lấy từ đợt ươm (kế hoạch có đợt ươm nguồn, hoặc chu kỳ gắn đợt ươm): không gửi. */
  seedLotId: string;
  laneNumbers: number[];
  quantity: string;
  /** "% luống đạt (ước lượng)" của từng luống đã chọn, chữ người dùng gõ. */
  percents: Record<number, string>;
  /** Ảnh tại bè của phiên mới (1 đến 3). Sửa phiên không gửi ảnh: ảnh cũ giữ nguyên. */
  photos: Blob[];
};

/**
 * Những gì kiểm tra phiếu thả giống cần ngoài phiếu: ngày bắt đầu chu kỳ (rỗng khi bè chưa có chu kỳ), phiên mới hay phiên đang sửa (phiên mới bắt buộc ảnh),
 * giống lấy từ đợt ươm (không chọn lô giống), phần còn thả được của từng luống và các luống được để trống phần trăm (luống cũ của phiên đang sửa chưa có phần trăm).
 */
export type SeedingDraftContext = { cycleStart: string; isNew: boolean; fromNursery: boolean; limits: Record<number, number>; optional: number[] };
