import type { CycleListItem } from "@/features/farming/models/Cycle";
import type { CultivationLogView } from "@/features/farming/models/CultivationLog";
import type { SeedLotRef } from "@/features/farming/models/Seeding";
import type { LotTraceSearchItem } from "@/features/traceability/models/LotTracing";
import type { OriginState } from "@/models/OriginState";

/* Sửa dữ liệu truy xuất (TRACE-03) theo `TraceCorrectionDtos.cs`, và truy từ lô giống tới hóa đơn, của backend. */

/** Các chu kỳ của bè, mới nhất trước. */
export type TraceCorrectionCycles = { raftId: string; raftCode: string; cycles: CycleListItem[]; needsOwnerApproval: boolean };

/** Một phiên thả giống chỉ còn sửa được ở đây; `lotCodes` là các lô thu hoạch có luống của phiên. */
export type TraceSeedingItem = { id: string; seedingDate: string; seedLot: SeedLotRef; quantity: number; laneNumbers: number[]; lotCodes: string[]; rowVersion: string };

/** Một lô thu hoạch của chu kỳ đã đóng. */
export type TraceHarvestLotItem = {
  id: string;
  lotCode: string;
  harvestedAt: string;
  harvestDate: string;
  laneNumbers: number[];
  finishedLaneNumbers: number[];
  cageCount: number;
  estimatedKg: number;
  originState: OriginState;
  rowVersion: string;
};

/** Các bản ghi của một chu kỳ chỉ còn sửa được ở đây (BR-TRACE-04). */
export type TraceCorrectionRecords = {
  cycleId: string;
  raftId: string;
  raftCode: string;
  startDate: string;
  closeDate: string | null;
  seedingRecords: TraceSeedingItem[];
  cultivationLogs: CultivationLogView[];
  harvestLots: TraceHarvestLotItem[];
  needsOwnerApproval: boolean;
};

export type TraceCorrectionKind = "seeding" | "log" | "lot";

/** Xem trước một lần sửa: giá trị trước và sau, các lô có thông tin nguồn gốc đổi theo. `after` null với nhật ký nuôi. */
export type TraceCorrectionPreview = {
  before: Record<string, unknown>;
  after: Record<string, unknown> | null;
  changedFields: string[];
  affectedLots: { id: string; lotCode: string; originState: OriginState }[];
  affectedPublishedLotCodes: string[];
  needsOwnerApproval: boolean;
  rowVersion: string;
};

/** Một giá trị đổi, đã viết thành chữ. */
export type CorrectionChange = { label: string; before: string; after: string };

export type SeedingCorrectionDraft = { seedingDate: string; seedLotId: string; lanes: number[]; quantity: string; reason: string };

/** Kết quả lưu của phiên thả giống và lô thu hoạch: các lô đã công bố đổi trang nguồn gốc theo. */
export type TraceCorrected = { affectedPublishedLotCodes: string[] };

/** Một hóa đơn đã bán lô lớn lên từ lô giống; tên khách null khi người xem không có quyền xem hóa đơn của vùng. */
export type SeedForwardInvoice = {
  invoiceId: string;
  invoiceCode: string;
  invoiceDate: string;
  zoneCode: string;
  customerName: string | null;
  customerPhone: string | null;
  walkIn: boolean;
  kg: number;
};

/** Truy xuôi từ lô giống hay nhà cung cấp tới các lô thu hoạch và hóa đơn. */
export type SeedForwardTrace = { lots: { lot: LotTraceSearchItem; invoices: SeedForwardInvoice[] }[]; message: string | null; messageCode: string | null };
