import type { CultivationLogDraft, CultivationLogSaved } from "@/features/farming/models/CultivationLog";
import type { HarvestLot, LotCorrection } from "@/features/farming/models/HarvestLot";
import type {
  SeedForwardTrace, SeedingCorrectionDraft, TraceCorrected, TraceCorrectionCycles, TraceCorrectionPreview, TraceCorrectionRecords, TraceSeedingItem,
} from "@/features/traceability/models/TraceCorrection";
import { lotCorrectionBody, seedingCorrectionBody } from "@/features/traceability/utils/traceCorrection";
import { api } from "@/services/httpClient";
import { appendFieldPhotos } from "@/utils/imageFile";
import { queryString } from "@/utils/queryString";

/** Các chu kỳ của bè, đang mở và đã đóng, để chọn chu kỳ cần sửa. */
export const correctionCycles = (raftId: string) => api<TraceCorrectionCycles>(`/api/rafts/${raftId}/trace-corrections`);

/** Các bản ghi của chu kỳ chỉ còn sửa được ở màn sửa dữ liệu truy xuất. */
export const correctionRecords = (cycleId: string) => api<TraceCorrectionRecords>(`/api/cultivation-cycles/${cycleId}/trace-corrections`);

/** Kiểm tra như khi lưu và trả giá trị trước, sau. Không đổi gì. */
export const previewSeedingCorrection = (item: TraceSeedingItem, draft: SeedingCorrectionDraft) =>
  api<TraceCorrectionPreview>(`/api/seeding-records/${item.id}/trace-correction/preview`, { method: "POST", body: seedingCorrectionBody(draft) });

/** Quản lý vùng lưu kèm `ownerApproved` sau khi xác nhận Chủ HTX đã đồng ý. */
export const saveSeedingCorrection = (item: TraceSeedingItem, draft: SeedingCorrectionDraft, ownerApproved: boolean) =>
  api<TraceCorrected>(`/api/seeding-records/${item.id}/trace-correction`, { method: "PUT", body: { ...seedingCorrectionBody(draft), rowVersion: item.rowVersion, ownerApproved } });

export const previewLogCorrection = (logId: string) => api<TraceCorrectionPreview>(`/api/cultivation-logs/${logId}/trace-correction/preview`);

export async function saveLogCorrection(logId: string, draft: CultivationLogDraft, reason: string, ownerApproved: boolean) {
  const form = new FormData();
  form.append("visitDate", draft.visitDate);
  form.append("logType", draft.logType);
  form.append("notes", draft.notes.trim());
  draft.keepPhotos.forEach((photo) => form.append("keepPhotoKeys", photo.key));
  await appendFieldPhotos(form, "photos", draft.newPhotos);
  form.append("reason", reason.trim());
  form.append("ownerApproved", String(ownerApproved));
  await api<CultivationLogSaved>(`/api/cultivation-logs/${logId}/trace-correction`, { method: "PUT", form });
  // Nhật ký không đổi nguồn gốc của lô nào.
  return { affectedPublishedLotCodes: [] as string[] };
}

export const previewLotCorrection = (lot: HarvestLot, draft: LotCorrection, reason: string) =>
  api<TraceCorrectionPreview>(`/api/harvest-lots/${lot.id}/trace-correction/preview`, { method: "POST", body: lotCorrectionBody(lot, draft, reason) });

export async function saveLotCorrection(lot: HarvestLot, draft: LotCorrection, reason: string, ownerApproved: boolean) {
  const body = lotCorrectionBody(lot, draft, reason);
  const form = new FormData();
  body.laneNumbers.forEach((n) => form.append("laneNumbers", String(n)));
  body.finishedLaneNumbers.forEach((n) => form.append("finishedLaneNumbers", String(n)));
  form.append("cageCount", String(body.cageCount));
  if (body.estimatedKg !== null) form.append("estimatedKg", String(body.estimatedKg));
  body.keepPhotoKeys.forEach((key) => form.append("keepPhotoKeys", key));
  await appendFieldPhotos(form, "photos", draft.photos);
  form.append("reason", body.reason);
  form.append("rowVersion", lot.rowVersion);
  form.append("ownerApproved", String(ownerApproved));
  return api<TraceCorrected>(`/api/harvest-lots/${lot.id}/trace-correction`, { method: "PUT", form });
}

/** Từ mã lô giống, mã phiếu nhập hoặc tên nhà cung cấp tới các lô thu hoạch, hóa đơn và khách. */
export const traceFromSeed = (term: string) => api<SeedForwardTrace>(`/api/harvest-lots/trace-by-seed-lot${queryString({ term: term.trim() })}`);
