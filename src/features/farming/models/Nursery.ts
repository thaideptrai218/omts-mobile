import type { SavedPhoto } from "@/models/Photo";

/** Lọc danh sách đợt ươm theo trạng thái. */
export type NurseryFilter = "all" | "nursing" | "completed" | "closed" | "cancelled";

/** Một đợt ươm trong danh sách (`GET api/nursery-batches`). Số sống sót và hao hụt là ước tính bằng mắt. */
export type NurseryBatchItem = {
  id: string;
  code: string;
  zoneId: string;
  zoneCode: string;
  zoneName: string;
  seedLotCode: string;
  itemName: string | null;
  quantityIn: number;
  startDate: string;
  daysNursing: number;
  statusId: number;
  statusLabel: string;
  survivors: number | null;
  /** Số mảnh còn để thả khi chờ thả; null khi đang ươm hoặc đã hủy. */
  remaining: number | null;
  closeLossPieces: number | null;
  productName: string | null;
};

export type NurserySeedLotRef = { id: string; code: string; receiptCode: string | null; itemName: string | null; unit: string | null; supplierName: string | null };

/** Chu kỳ đã lấy giống từ đợt ươm để thả. */
export type NurseryUsage = { cycleId: string; raftId: string; raftCode: string; seeded: number; lastSeedingOn: string };

export type NurseryCrewMember = { id: string; code: string | null; name: string };

/** Chi tiết một đợt ươm (`GET api/nursery-batches/{id}`). */
export type NurseryBatch = Omit<NurseryBatchItem, "seedLotCode" | "itemName"> & {
  seedLot: NurserySeedLotRef;
  /** Phần của lô giống còn trong kho, ngoài mọi đợt ươm. */
  seedLotOnHand: number;
  note: string | null;
  completedOn: string | null;
  lossPieces: number | null;
  lossPercent: number | null;
  seeded: number | null;
  closedOn: string | null;
  closeReason: string | null;
  cancelReason: string | null;
  issueCode: string | null;
  recordedByName: string | null;
  responsibleAccountId: string | null;
  responsibleName: string | null;
  workDayPlanId: string | null;
  workDayPlanCode: string | null;
  startPhotos: SavedPhoto[];
  completionPhotos: SavedPhoto[];
  canEdit: boolean;
  canComplete: boolean;
  canCorrectSurvivors: boolean;
  canClose: boolean;
  usage: NurseryUsage[] | null;
  crew: NurseryCrewMember[] | null;
  rowVersion: string;
};

export type NurseryBatchSaved = { batch: NurseryBatch };

/** Lô giống còn tồn kho để ươm, cho kế hoạch ươm không ghi sẵn lô giống. */
export type NurserySeedLot = { id: string; code: string; itemName: string | null; unit: string; supplierName: string | null; onHand: number };
export type NurserySeedLotList = { lots: NurserySeedLot[] };

/** Phiếu bắt đầu ươm và phiếu sửa: chữ người dùng gõ, đổi sang số khi gửi. `seedLotId` và `startDate` chỉ gửi khi kế hoạch không ghi sẵn lô giống. */
export type NurseryDraft = { seedLotId: string; quantity: string; startDate: string; note: string; keepPhotos: SavedPhoto[]; photos: Blob[] };

export type NurseryCompletion = {
  survivors: string;
  completedOn: string;
  photos: Blob[];
  /** Kế hoạch Hoàn tất ươm: ngày hoàn tất là ngày của kế hoạch, kế hoạch xong cùng đợt ươm. */
  planId: string | null;
  /** Chủ HTX cho hoàn tất dù còn người chưa chấm công ra (MSG-LABOR-37). */
  approvalReason: string | null;
};
