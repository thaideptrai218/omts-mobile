import type { Paged } from "@/models/Pagination";

/* Lô giống: mỗi dòng giống của phiếu nhập đã hoàn thành, theo `api/seed-lots`. Số lượng theo đơn vị gốc của giống (`unitName`). */

export type SeedLotState = "Unused" | "Nursing" | "PartlySeeded" | "FullySeeded" | "FullyReturned" | "FullyLost" | "UsedUp";

/** Lọc theo trạng thái; "all" là mọi lô, "left" là lô còn dùng được (chưa dùng, đang ươm, đang thả dở), "done" là lô đã hết. */
export type SeedLotFilter = "all" | "left" | "done";

export type SeedLotQuery = { filter: SeedLotFilter; zoneId: string; search: string; from: string; to: string };

export type SeedLotItem = {
  /** Mã dòng phiếu nhập, cũng là mã của lô giống. */
  id: string;
  seedLotCode: string;
  receiptId: string;
  receiptCode: string;
  receivedAt: string;
  supplier: { id: string; code: string; name: string };
  item: { id: string; code: string; name: string };
  product: { id: string; code: string; name: string } | null;
  unitName: string;
  receivedQty: number;
  returnedQty: number;
  /** Đang trong khu ươm: đợt đang ươm cộng số còn lại của đợt đã ươm xong. */
  nursingQty: number;
  nurseryLossQty: number;
  seededQty: number;
  /** Xuất tay và xuất hủy. */
  issuedOtherQty: number;
  remainingQty: number;
  /** Phần còn trong kho, chưa đem ươm. */
  availableQty: number;
  state: SeedLotState;
  lastUsedAt: string | null;
  /** Số kg các chu kỳ của lô cho ra, đã bán, khách trả; ước tính khi chu kỳ lấy giống từ nhiều lô hoặc lô hàu chưa cân. */
  harvestedKg: number;
  soldKg: number;
  returnedFromSaleKg: number;
  figuresEstimated: boolean;
};

export type SeedLotPage = Paged<SeedLotItem>;

export type SeedLot = SeedLotItem & {
  nurseryBatches: { id: string; code: string; statusId: number; quantityIn: number; survivors: number | null; startDate: string }[];
  seedings: { id: string; cycleId: string; raftCode: string; zoneCode: string; quantity: number; seededAt: string }[];
  returns: { id: string; code: string; quantity: number; returnedAt: string; statusId: number }[];
  issues: { id: string; code: string; kind: string; quantity: number; issuedAt: string }[];
  cycles: { id: string; raftCode: string; zoneCode: string; statusId: number; productCode: string | null }[];
  harvestLots: { id: string; lotCode: string; statusId: number; weighedKg: number | null; estimatedKg: number }[];
};

/** Một việc trong lịch sử lô giống; `to` là màn mở khi bấm. */
export type SeedLotEvent = { key: string; at: string; title: string; detail: string; to?: string };
