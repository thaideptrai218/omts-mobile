import type {
  HarvestLot, HarvestLotPage, HarvestLotQuery, HarvestLotSaved, LanesFinished, LotCloseDraft, LotCorrection, LotFilter, LotMovement,
} from "@/features/farming/models/HarvestLot";
import { LOT_STATUS } from "@/features/farming/utils/harvestLotText";
import { api } from "@/services/httpClient";
import { parseNumber } from "@/utils/format";
import { appendFieldPhotos } from "@/utils/imageFile";
import { queryString } from "@/utils/queryString";

const BASE = "/api/harvest-lots";

const FILTER_STATUS: Record<LotFilter, number | undefined> = {
  all: undefined, waiting: LOT_STATUS.awaitingWeighing, open: LOT_STATUS.open, reopened: LOT_STATUS.reopened, closed: LOT_STATUS.closed,
};

/** Các lô của những vùng được xem, mới thu trước. */
export const listHarvestLots = ({ filter, zoneId, raftId, search, from, to }: HarvestLotQuery, page: number) =>
  api<HarvestLotPage>(`${BASE}${queryString({ statusId: FILTER_STATUS[filter], zoneId, raftId, search, from, to, sort: "harvestedAt", sortDir: "desc", page, pageSize: 20 })}`);

export const getHarvestLot = (id: string) => api<HarvestLot>(`${BASE}/${id}`);

/** Hàng vào, ra của lô, cũ nhất trước. */
export const lotMovements = (id: string) => api<LotMovement[]>(`${BASE}/${id}/movements`);

/** HARVEST-02: đóng lô; số kg còn lại không bán trừ khỏi kho. */
export async function closeHarvestLot(lot: HarvestLot, draft: LotCloseDraft) {
  const leftoverKg = parseNumber(draft.leftover) ?? 0;
  const body = {
    leftoverKg, rowVersion: lot.rowVersion,
    ...(leftoverKg > 0 ? { reason: draft.reason } : {}),
    ...(draft.approvalReason !== null ? { ownerApproved: true, approvalReason: draft.approvalReason.trim() } : {}),
  };
  return (await api<HarvestLotSaved>(`${BASE}/${lot.id}/close`, { method: "POST", body })).lot;
}

/** Mở lại lô đã đóng kèm lý do; số kg đã trừ khi đóng trở lại kho. */
export const reopenHarvestLot = async (lot: HarvestLot, reason: string) =>
  (await api<HarvestLotSaved>(`${BASE}/${lot.id}/reopen`, { method: "POST", body: { rowVersion: lot.rowVersion, reason: reason.trim() } })).lot;

/** Xóa lô ghi nhầm, chưa có hóa đơn. */
export const removeHarvestLot = (lot: HarvestLot, reason: string) =>
  api<unknown>(`${BASE}/${lot.id}/remove`, { method: "POST", body: { reason: reason.trim(), rowVersion: lot.rowVersion } }).then(() => true);

/**
 * HARVEST-01.1: sửa lô đã ghi, kèm lý do. Số lồng và các dòng sản phẩm gửi lại nguyên như cũ (bản web cũng khóa số lồng khi sửa); lô đã cân thì kg lấy
 * theo phiếu cân. Người thu không gửi nên giữ nguyên.
 */
export async function correctHarvestLot(lot: HarvestLot, draft: LotCorrection, reason: string) {
  const form = new FormData();
  draft.lanes.forEach((n) => form.append("laneNumbers", String(n)));
  draft.finished.filter((n) => draft.lanes.includes(n)).forEach((n) => form.append("finishedLaneNumbers", String(n)));
  form.append("cageCount", String(lot.cageCount));
  lot.productLines.forEach((line, i) => {
    form.append(`productLines[${i}].productId`, line.productId);
    form.append(`productLines[${i}].cageCount`, String(line.cageCount));
    form.append(`productLines[${i}].kg`, String(line.kg));
  });
  const kg = parseNumber(draft.estimatedKg);
  if (!lot.productLines.length && kg !== null) form.append("estimatedKg", String(kg));
  draft.keepPhotos.forEach((key) => form.append("keepPhotoKeys", key));
  await appendFieldPhotos(form, "photos", draft.photos);
  form.append("reason", reason.trim());
  form.append("rowVersion", lot.rowVersion);
  return (await api<HarvestLotSaved>(`${BASE}/${lot.id}`, { method: "PUT", form })).lot;
}

/** Đánh dấu các luống của bè đã thu xong, một lần cho tất cả: một luống bị từ chối thì không luống nào đổi. */
export const finishRaftHarvest = (raftId: string, laneNumbers: readonly number[], approvalReason: string | null) =>
  api<LanesFinished>(`/api/rafts/${raftId}/finish-harvest`, {
    method: "POST",
    body: { laneNumbers, ...(approvalReason !== null ? { ownerApproved: true, approvalReason: approvalReason.trim() } : {}) },
  });
