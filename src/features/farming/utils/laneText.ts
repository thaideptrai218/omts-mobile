import type { RaftLaneState } from "@/features/farming/models/HarvestPlan";
import type { LaneAction, LaneActionDraft, LaneIncident, LaneIncidentKind, LaneProgressChange, LaneProgressDraft, LaneStockItem } from "@/features/farming/models/Lane";
import type { RaftProgressLane } from "@/features/farming/models/Seeding";
import type { Label } from "@/models/UI";
import { percentText } from "@/features/farming/utils/lanePercents";
import { num, parseNumber } from "@/utils/format";

/** Giới hạn của máy chủ: lý do, ảnh của một sự cố. */
export const LANE_LIMITS = { reason: 500, photos: 3 } as const;

/** Luống đã gỡ khỏi bè (chỉ còn hiện vì có bản ghi cũ trong chu kỳ). */
export const LANE_REMOVED = 2002;

/** Luống đang có giống treo. */
export const laneHasSeed = (state: RaftLaneState) => state === "Growing" || state === "BeingHarvested";

/** Trạng thái hôm nay của một luống. */
export function laneLabel(lane: Pick<RaftProgressLane, "statusId" | "state" | "isDamaged" | "isOutOfService">): Label {
  if (lane.statusId === LANE_REMOVED) return { text: "Đã gỡ", tone: "neutral" };
  if (lane.isOutOfService || lane.state === "OutOfService") return { text: "Ngừng dùng", tone: "neutral" };
  if (lane.isDamaged) return { text: "Đang hỏng", tone: "danger" };
  if (lane.state === "Growing") return { text: "Đang nuôi", tone: "success" };
  if (lane.state === "BeingHarvested") return { text: "Đang thu", tone: "warning" };
  if (lane.state === "Harvested") return { text: "Đã thu hết", tone: "neutral" };
  return { text: "Chưa thả", tone: "neutral" };
}

/** Các việc làm được với luống, theo trạng thái hiện tại. */
export function laneActions(lane: Pick<RaftProgressLane, "statusId" | "isDamaged" | "isOutOfService">): LaneAction[] {
  if (lane.statusId === LANE_REMOVED) return [];
  if (lane.isOutOfService) return ["restore"];
  return lane.isDamaged ? ["repair", "stop"] : ["damage", "stop"];
}

export const LANE_ACTION_TEXT: Record<LaneAction, string> = { damage: "Báo hỏng luống", repair: "Đã sửa xong luống", stop: "Ngừng dùng luống", restore: "Dùng lại luống" };

export const LANE_ACTION_DONE: Record<LaneAction, string> = { damage: "Đã báo hỏng luống.", repair: "Đã ghi sửa luống.", stop: "Đã ngừng dùng luống.", restore: "Luống đã dùng lại được." };

const KIND: Record<LaneIncidentKind, string> = { Damaged: "Báo hỏng", Repaired: "Đã sửa", OutOfService: "Ngừng dùng", Restored: "Dùng lại" };

export const incidentText = (incident: Pick<LaneIncident, "kind">) => KIND[incident.kind] ?? "Sự cố";

/** "Phao 2 cái, Dây 3,5 m". */
export const incidentMaterials = (incident: LaneIncident) => incident.materials.map((m) => `${m.itemName} ${num(m.quantity, m.unit)}`).join(", ");

const percent = (n: number | null) => (n === null ? "chưa ghi" : `${percentText(n)}%`);

/** "Đã thả 60% → 100%". Chỉ nêu phần có đổi. */
export function progressChangeText(change: LaneProgressChange): string {
  return [
    change.oldSeededPercent !== change.seededPercent && `Đã thả ${percent(change.oldSeededPercent)} → ${percent(change.seededPercent)}`,
    change.oldHarvestedPercent !== change.harvestedPercent && `Đã thu ${percent(change.oldHarvestedPercent)} → ${percent(change.harvestedPercent)}`,
  ].filter(Boolean).join("; ");
}

/** Lỗi của phiếu sự cố trước khi gửi; chuỗi rỗng là hợp lệ. Báo hỏng cần lý do và ảnh, ngừng dùng cần lý do. */
export function laneActionError(action: LaneAction, draft: LaneActionDraft, stock: readonly LaneStockItem[]): string {
  if ((action === "damage" || action === "stop") && !draft.reason.trim()) return action === "damage" ? "Ghi luống hỏng khi nào, hỏng thế nào." : "Nhập lý do ngừng dùng luống.";
  if (action === "damage" && !draft.photos.length) return "Cần ít nhất một ảnh hiện trường.";
  if (draft.photos.length > LANE_LIMITS.photos) return `Tối đa ${LANE_LIMITS.photos} ảnh.`;
  for (const line of draft.materials) {
    const item = stock.find((s) => s.id === line.itemId);
    const quantity = parseNumber(line.quantity);
    if (!item) return "Chọn vật tư đã dùng.";
    if (quantity === null || quantity <= 0) return `Nhập số lượng ${item.name} đã dùng.`;
    if (quantity > item.onHand) return `Kho chỉ còn ${num(item.onHand, item.unit)} ${item.name}.`;
  }
  return "";
}

const validPercent = (text: string) => {
  const n = parseNumber(text);
  return n !== null && n >= 0 && n <= 100 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;
};

export const progressDraft = (lane: Pick<RaftProgressLane, "seededPercent" | "harvestedPercent">): LaneProgressDraft => ({
  seeded: percentText(lane.seededPercent), harvested: lane.harvestedPercent === null ? "" : percentText(lane.harvestedPercent),
});

export function progressError(lane: Pick<RaftProgressLane, "seededPercent" | "harvestedPercent">, draft: LaneProgressDraft): string {
  if (!draft.seeded.trim() && !draft.harvested.trim()) return "Nhập phần trăm đã thả hoặc đã thu.";
  for (const text of [draft.seeded, draft.harvested]) if (text.trim() && !validPercent(text)) return "Phần trăm phải từ 0 đến 100, tối đa 2 số sau dấu phẩy.";
  const start = progressDraft(lane);
  return start.seeded === draft.seeded && start.harvested === draft.harvested ? "Chưa có thay đổi nào để lưu." : "";
}
