import type { Paged } from "@/models/Pagination";

/* Lô thu hoạch (HARVEST-01 đến HARVEST-03), theo `api/harvest-lots` của máy chủ. */

/** Vì sao lô đóng: bán hết, không bán hết, hư hỏng, hết hạn bán. */
export type LotCloseReason = "SoldWholeLot" | "Unsold" | "Spoiled" | "TimeLimitReached";

/** Số kg của lô: đã lập hóa đơn, trả lại, đã bán (đã trừ trả lại), còn lại, hao hụt. */
export type LotFigures = {
  invoicedKg: number;
  returnedKg: number;
  soldKg: number;
  remainingKg: number;
  lostKg: number;
  /** Lô còn đang bán nên số liệu chưa chốt. */
  notFinal?: boolean;
  disposedKg?: number;
  differenceKg?: number;
};

export type CodeRef = { id: string; code: string };

/** Một lô trong danh sách. */
export type HarvestLotItem = {
  id: string;
  lotCode: string;
  harvestedAt: string;
  harvestDate: string;
  zoneId: string;
  zoneCode: string;
  raftId: string;
  raftCode: string;
  products: { productId: string; code: string; name: string }[];
  cageCount: number;
  estimatedKg: number;
  weighedKg: number | null;
  figures: LotFigures;
  statusId: number;
  status: string;
  harvestPlan: CodeRef | null;
  /** Đã tới ngày tự đóng nhưng còn kg của phiếu cân chưa lập hóa đơn. */
  autoCloseHeld?: boolean;
};

/** Tổng của mọi lô khớp bộ lọc, không chỉ trang đang xem. */
export type HarvestLotTotals = { cageCount: number; estimatedKg: number; weighedKg: number; soldKg: number; remainingKg: number; lostKg: number };

export type HarvestLotPage = Paged<HarvestLotItem> & { totals: HarvestLotTotals };

/** Lọc danh sách lô theo trạng thái; "all" là mọi lô. */
export type LotFilter = "all" | "waiting" | "open" | "reopened" | "closed";

export type HarvestLotQuery = { filter: LotFilter; zoneId: string; raftId?: string; search: string; from: string; to: string };

/** Một sản phẩm của lô. `kg` là kg ước tính lúc ghi nhận, `weighedKg` là kg cân thực tế. */
export type LotProductLine = { productId: string; productCode: string; productName: string; cageCount: number; kg: number; weighedKg: number | null };

/** Kho của một sản phẩm trong lô. `soldKg` chưa trừ phần khách trả lại. */
export type LotProductStock = {
  productId: string;
  productCode: string;
  productName: string;
  harvestedKg: number;
  soldKg: number;
  remainingKg: number;
  returnedKg: number;
};

export type LotPhoto = { key: string; sortOrder: number; url: string };

export type LotCrewMember = { id: string; name: string; code?: string | null };

/** Giấy tờ nối với lô: giống đã thả, đợt ươm, đơn đặt hàng, hóa đơn bán hết lô. */
export type LotReferences = {
  seedLots: { receiptId: string; receiptCode: string; lineNumber: number; seedLotCode: string | null; itemName: string | null }[];
  nurseryBatch: CodeRef | null;
  salesOrders: (CodeRef & { statusId?: number | null })[];
  closedByInvoice: CodeRef | null;
};

/** Chi tiết một lô; các cờ `can…` là việc người đang đăng nhập làm được ngay lúc này. */
export type HarvestLot = {
  id: string;
  lotCode: string;
  cycleId: string;
  raftId: string;
  raftCode: string;
  zoneId: string;
  zoneCode: string;
  harvestedAt: string;
  harvestDate: string;
  laneNumbers: number[];
  finishedLaneNumbers: number[];
  lanePercents?: { laneNumber: number; percent: number }[] | null;
  cageCount: number;
  kgPerCage: number;
  estimatedKg: number;
  weighedKg: number | null;
  weighedAt: string | null;
  weighedByName: string | null;
  figures: LotFigures;
  statusId: number;
  status: string;
  reopenedOn: string | null;
  closeDate: string | null;
  leftoverKg: number | null;
  closeReason: LotCloseReason | null;
  photos: LotPhoto[];
  recordedByName: string | null;
  canCorrect: boolean;
  canRemove: boolean;
  canClose: boolean;
  canReopen: boolean;
  canWeigh: boolean;
  rowVersion: string;
  productLines: LotProductLine[];
  productStocks?: LotProductStock[] | null;
  harvestPlan: CodeRef | null;
  workDayPlanId?: string | null;
  workDayPlanCode?: string | null;
  overPlanReason: string | null;
  crew?: LotCrewMember[] | null;
  references?: LotReferences | null;
  autoCloseHeld?: boolean;
};

export type LotMovementKind = "Harvest" | "Sale" | "Disposal" | "Return" | "Reversal" | "LotClose";

/** Một lần hàng vào, ra của lô: thu, bán, trả, xuất hủy, đóng lô. `quantityKg` âm là hàng ra. */
export type LotMovement = {
  id: string;
  occurredAt: string;
  kind: LotMovementKind;
  documentId: string | null;
  documentCode: string | null;
  productName: string | null;
  quantityKg: number;
  transactionPrice: number | null;
  partyName: string | null;
  salesOrderCode: string | null;
};

/** Câu trả lời sau khi sửa, đóng, mở lại lô. */
export type HarvestLotSaved = { lot: HarvestLot };

/** Đóng lô bằng tay: số kg còn lại không bán và lý do khi còn kg. */
export type LotCloseDraft = { leftover: string; reason: "Unsold" | "Spoiled"; approvalReason: string | null };

/** Phiếu sửa lô: luống, luống đã thu hết, ảnh giữ lại, ảnh mới và lý do. Số lồng và kg không sửa ở đây. */
export type LotCorrection = { lanes: number[]; finished: number[]; keepPhotos: string[]; photos: Blob[]; estimatedKg: string };

/** Kết quả hoàn tất thu hoạch các luống của bè. */
export type LanesFinished = { finished: number[]; alreadyFinished: number[] };

/** Luống máy chủ chưa cho hoàn tất và lý do. */
export type LaneFinishRefusal = { laneNumber: number; reasonCode: string; message: string };
