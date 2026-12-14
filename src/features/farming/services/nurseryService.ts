import type {
  NurseryBatch, NurseryBatchItem, NurseryBatchSaved, NurseryCompletion, NurseryDraft, NurseryFilter, NurserySeedLotList,
} from "@/features/farming/models/Nursery";
import type { Paged } from "@/models/Pagination";
import { api } from "@/services/httpClient";
import { parseNumber } from "@/utils/format";
import { appendFieldPhotos } from "@/utils/imageFile";
import { queryString } from "@/utils/queryString";

const BASE = "/api/nursery-batches";

/** Đợt ươm của các vùng được xem, mới nhất trước; khoảng ngày tính theo ngày bắt đầu ươm. */
export const listNurseryBatches = (filter: NurseryFilter, zoneId: string, search: string, from: string, to: string, page: number) =>
  api<Paged<NurseryBatchItem>>(`${BASE}${queryString({ status: filter, zoneId, search, from, to, page, pageSize: 20 })}`);

export const getNurseryBatch = (id: string) => api<NurseryBatch>(`${BASE}/${id}`);

/** Lô giống còn tồn kho để ươm ở vùng. */
export const nurserySeedLots = async (zoneId: string) => (await api<NurserySeedLotList>(`${BASE}/seed-lots${queryString({ zoneId })}`)).lots;

/** Số gửi trong multipart: dấu chấm thập phân, không phân cách nghìn. */
const formNumber = (text: string) => String(parseNumber(text));

/**
 * NURSERY-01: bắt đầu ươm từ một kế hoạch ngày làm Ươm giống của vùng (bắt buộc). Kế hoạch ghi sẵn lô giống (`planHasLot`) thì lô, ngày, người phụ trách
 * và đội lấy theo kế hoạch; kế hoạch cũ không có lô thì gửi lô và ngày chọn trên phiếu.
 */
export async function startNursery(zoneId: string, planId: string, planHasLot: boolean, draft: NurseryDraft, responsibleAccountId: string) {
  const form = new FormData();
  form.append("workDayPlanId", planId);
  form.append("quantity", formNumber(draft.quantity));
  if (!planHasLot) {
    form.append("seedLotId", draft.seedLotId);
    form.append("startDate", draft.startDate);
    form.append("responsibleAccountId", responsibleAccountId);
  }
  if (draft.note.trim()) form.append("note", draft.note.trim());
  await appendFieldPhotos(form, "photos", draft.photos);
  return (await api<NurseryBatchSaved>(`/api/zones/${zoneId}/nursery-batches`, { method: "POST", form })).batch;
}

/** NURSERY-02: sửa khi đang ươm. Chỉ gửi ảnh khi có đổi ảnh: khi đó đợt ươm giữ đúng các ảnh cũ nêu trong phiếu và thêm ảnh mới. */
export async function editNursery(batch: NurseryBatch, draft: NurseryDraft) {
  const form = new FormData();
  form.append("quantity", formNumber(draft.quantity));
  form.append("startDate", draft.startDate);
  form.append("note", draft.note.trim());
  form.append("rowVersion", batch.rowVersion);
  if (batch.responsibleAccountId) form.append("responsibleAccountId", batch.responsibleAccountId);
  if (draft.photos.length || draft.keepPhotos.length !== batch.startPhotos.length) {
    draft.keepPhotos.forEach((photo) => form.append("keepPhotoIds", photo.id));
    await appendFieldPhotos(form, "photos", draft.photos);
  }
  return (await api<NurseryBatchSaved>(`${BASE}/${batch.id}`, { method: "PUT", form })).batch;
}

/** NURSERY-02: hủy khi đang ươm; số mảnh trả lại lô giống trong kho. */
export const cancelNursery = async (batch: NurseryBatch, reason: string) =>
  (await api<NurseryBatchSaved>(`${BASE}/${batch.id}/cancel`, { method: "POST", body: { reason: reason.trim(), rowVersion: batch.rowVersion } })).batch;

/** NURSERY-03: hoàn tất ươm với số sống sót ước tính; đợt ươm thành nguồn giống để thả. */
export async function completeNursery(batch: NurseryBatch, draft: NurseryCompletion) {
  const form = new FormData();
  form.append("survivors", formNumber(draft.survivors));
  form.append("rowVersion", batch.rowVersion);
  if (draft.planId) form.append("workDayPlanId", draft.planId); else form.append("completedOn", draft.completedOn);
  if (draft.approvalReason !== null) {
    form.append("ownerApproved", "true");
    form.append("approvalReason", draft.approvalReason.trim());
  }
  await appendFieldPhotos(form, "photos", draft.photos);
  return (await api<NurseryBatchSaved>(`${BASE}/${batch.id}/complete`, { method: "POST", form })).batch;
}

/** NURSERY-04: sửa số sống sót ước tính, kèm lý do. */
export const correctSurvivors = async (batch: NurseryBatch, survivors: string, reason: string) =>
  (await api<NurseryBatchSaved>(`${BASE}/${batch.id}/survivors`, { method: "POST", body: { survivors: parseNumber(survivors), reason: reason.trim(), rowVersion: batch.rowVersion } })).batch;

/** NURSERY-05: đóng đợt ươm; số mảnh còn lại ghi là hao hụt. */
export const closeNursery = async (batch: NurseryBatch, reason: string) =>
  (await api<NurseryBatchSaved>(`${BASE}/${batch.id}/close`, { method: "POST", body: { reason: reason.trim() || null, rowVersion: batch.rowVersion } })).batch;
