import type { RaftLaneState } from "@/features/farming/models/HarvestPlan";

/* Luống bè: sự cố (hỏng, sửa, ngừng dùng, dùng lại) và tiến độ thả, thu, theo `api/rafts/{id}/lanes` của máy chủ. */

/** Một lần sửa tay phần trăm đã thả, đã thu của luống. */
export type LaneProgressChange = {
  at: string;
  byName: string | null;
  reason: string | null;
  oldSeededPercent: number | null;
  seededPercent: number | null;
  oldHarvestedPercent: number | null;
  harvestedPercent: number | null;
};

export type LaneIncidentKind = "Damaged" | "Repaired" | "OutOfService" | "Restored";

/** Một việc trong lịch sử luống. */
export type LaneIncident = {
  id: string;
  laneNumber: number;
  kind: LaneIncidentKind;
  occurredAt: string;
  reason: string | null;
  /** Ngừng dùng luống đang có giống: giống trên luống coi như mất. */
  hadSeed: boolean;
  recordedByName: string | null;
  photos: { id: string; sortOrder: number; url: string }[];
  materials: { itemId: string; itemName: string; unit: string; quantity: number; issueCode: string | null }[];
};

export type LaneHistory = { raftId: string; raftCode: string; incidents: LaneIncident[] };

/** Việc làm được với một luống. */
export type LaneAction = "damage" | "repair" | "stop" | "restore";

/** Một vật tư lấy trong kho để sửa luống, số lượng là chữ người dùng gõ. */
export type LaneMaterialDraft = { itemId: string; quantity: string };

export type LaneActionDraft = { reason: string; photos: Blob[]; materials: LaneMaterialDraft[] };

/** Vật tư còn trong kho để chọn khi sửa luống. */
export type LaneStockItem = { id: string; code: string; name: string; unit: string; onHand: number };

/** Sửa tay tiến độ luống, chữ người dùng gõ; ô trống là không đổi. */
export type LaneProgressDraft = { seeded: string; harvested: string };

/** Luống đang thao tác: bè, phiên bản bè, và trạng thái luống hôm nay. */
export type LaneTarget = { raftId: string; rowVersion: string; laneNumber: number; state: RaftLaneState };
