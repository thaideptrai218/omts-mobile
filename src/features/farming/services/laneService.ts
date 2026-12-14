import type { LaneAction, LaneActionDraft, LaneHistory, LaneIncident, LaneMaterialDraft, LaneProgressDraft, LaneStockItem, LaneTarget } from "@/features/farming/models/Lane";
import { laneHasSeed } from "@/features/farming/utils/laneText";
import { listInputItems } from "@/features/purchasing/services/purchasingService";
import { api } from "@/services/httpClient";
import { parseNumber } from "@/utils/format";
import { appendFieldPhotos, appendPhoto, fieldPhoto } from "@/utils/imageFile";
import { queryString } from "@/utils/queryString";

/** Vật tư đang dùng (`StatusIds.Usage.InUse`). */
const IN_USE = 101;

const lanePath = (target: Pick<LaneTarget, "raftId" | "laneNumber">) => `/api/rafts/${target.raftId}/lanes/${target.laneNumber}`;

/** Lịch sử của một luống, mới nhất trước. */
export const laneHistory = async (raftId: string, laneNumber: number) =>
  (await api<LaneHistory>(`/api/rafts/${raftId}/lane-history${queryString({ laneNumber })}`)).incidents;

/** Vật tư còn trong kho để sửa luống. */
export const laneStock = async (): Promise<LaneStockItem[]> =>
  (await listInputItems({ group: "Material", statusId: IN_USE })).filter((item) => item.onHand > 0);

const materialsBody = (materials: readonly LaneMaterialDraft[]) =>
  materials.length ? { materials: materials.map((m) => ({ itemId: m.itemId, quantity: parseNumber(m.quantity) })) } : {};

/** Báo hỏng, sửa xong, ngừng dùng, dùng lại một luống. Sửa và dùng lại trừ vật tư trong kho cùng lúc. */
export async function saveLaneAction(target: LaneTarget, action: LaneAction, draft: LaneActionDraft): Promise<true> {
  const reason = draft.reason.trim();
  const { rowVersion } = target;
  if (action === "damage") {
    const form = new FormData();
    form.append("reason", reason);
    form.append("rowVersion", rowVersion);
    await appendFieldPhotos(form, "photos", draft.photos);
    await api<unknown>(`${lanePath(target)}/report-damage`, { method: "POST", form });
  } else if (action === "stop") {
    // Luống đang có giống thì máy chủ cần xác nhận mất giống; người dùng đã đọc câu này trên màn trước khi bấm.
    await api<unknown>(`${lanePath(target)}/out-of-service`, { method: "POST", body: { reason, rowVersion, confirm: laneHasSeed(target.state) } });
  } else {
    const path = action === "repair" ? "repair" : "restore-service";
    await api<unknown>(`${lanePath(target)}/${path}`, { method: "POST", body: { ...(reason ? { reason } : {}), rowVersion, ...materialsBody(draft.materials) } });
  }
  return true;
}

/** Sửa tay phần trăm đã thả, đã thu của luống; `cycleRowVersion` là phiên bản chu kỳ đang mở. */
export const changeLaneProgress = (target: LaneTarget, draft: LaneProgressDraft, reason: string, cycleRowVersion: string) =>
  api<unknown>(`${lanePath(target)}/progress`, {
    method: "PUT",
    body: {
      ...(draft.seeded.trim() ? { seededPercent: parseNumber(draft.seeded) } : {}),
      ...(draft.harvested.trim() ? { harvestedPercent: parseNumber(draft.harvested) } : {}),
      reason: reason.trim(), rowVersion: cycleRowVersion,
    },
  }).then(() => true);

/** Thêm ảnh cho một sự cố đã ghi (tối đa 3 ảnh). */
export async function addIncidentPhoto(target: Pick<LaneTarget, "raftId" | "laneNumber">, incidentId: string, photo: Blob) {
  const form = new FormData();
  appendPhoto(form, "file", await fieldPhoto(photo));
  return api<LaneIncident>(`${lanePath(target)}/incidents/${incidentId}/photos`, { method: "POST", form });
}
