import type { CultivationLogDraft, CultivationLogPage, CultivationLogQuery, CultivationLogSaved, CultivationLogView } from "@/features/farming/models/CultivationLog";
import type {
  CycleClosed, CycleClosePreview, CycleDraft, CycleListItem, CycleSaved, CycleStarted, CycleSummary, CycleView, OysterKind, ZoneCycleItem,
} from "@/features/farming/models/Cycle";
import type {
  MarkSeedingComplete, RaftProgress, SeedingCompletionPreview, SeedingDraft, SeedingDraftContext, SeedingList, SeedingRecordSaved, SeedingRecordView, SeedLotList,
} from "@/features/farming/models/Seeding";
import { lanePercentsError, lanePercentsJson } from "@/features/farming/utils/lanePercents";
import { api } from "@/services/httpClient";
import { parseNumber, todayIso } from "@/utils/format";
import { appendPhoto, shrinkImage } from "@/utils/imageFile";
import { queryString } from "@/utils/queryString";

/** Trạng thái chu kỳ nuôi (Status catalog của backend). */
export const CYCLE_STATUS = { open: 601, closed: 602 } as const;

/**
 * Giới hạn của backend: ghi chú nhật ký, lý do sửa hoặc xóa, đánh giá khi đóng chu kỳ, số ảnh của một nhật ký, ghi chú và số ảnh kế hoạch của chu kỳ,
 * lý do Chủ HTX cho hoàn tất khi còn người chưa chấm công ra.
 */
export const CULTIVATION_LIMITS = {
  notes: 2000, reason: 1000, assessment: 2000, photos: 10, photoBytes: 10 * 1024 * 1024, cycleNote: 1000, planPhotos: 3, approvalReason: 1000,
} as const;

/** Mã trạng thái "Đang dùng" của danh mục (sản phẩm): chỉ loại hàu đang dùng mới bắt đầu chu kỳ được. */
const IN_USE = 101;

/** Phiên thả giống mới cần 1 đến 3 ảnh tại bè, mỗi ảnh tối đa 10 MB. */
export const SEEDING_PHOTOS = 3;

// ---- Chu kỳ nuôi (CYCLE-01, CYCLE-05, CYCLE-06)

/** Màn Chu kỳ nuôi của một vùng: mỗi bè với chu kỳ đang mở hoặc chu kỳ đóng gần nhất và các nút được phép. */
export const zoneCycles = (zoneId: string) => api<ZoneCycleItem[]>(`/api/zones/${zoneId}/cultivation-cycles`);

/** Các chu kỳ của một bè, mới nhất trước. */
export const raftCycles = (raftId: string) => api<CycleListItem[]>(`/api/rafts/${raftId}/cultivation-cycles`);

export const getCycle = (cycleId: string) => api<CycleView>(`/api/cultivation-cycles/${cycleId}`);

/** Tổng kết chu kỳ: đã đóng thì tính tới ngày đóng, đang mở thì tính như thể đóng hôm nay. */
export const cycleSummary = (cycleId: string) => api<CycleSummary>(`/api/cultivation-cycles/${cycleId}/summary`);

/**
 * Các loại hàu chọn được cho chu kỳ: sản phẩm đang dùng, theo tên. Loại hàu chu kỳ đang nuôi luôn nằm trong danh sách dù đã ngừng dùng, để phiếu sửa
 * hiện đúng giá trị đang có.
 */
export const oysterKinds = (current?: Pick<OysterKind, "id" | "name"> | null) =>
  api<OysterKind[]>("/api/products").then((rows) => {
    const kinds = rows.filter((row) => row.statusId === IN_USE || row.id === current?.id);
    return current && !kinds.some((k) => k.id === current.id) ? [{ id: current.id, code: "", name: current.name, statusId: 0 }, ...kinds] : kinds;
  });

/**
 * Lối sửa kế hoạch của chu kỳ trên máy chủ (CYCLE-01.1): chu kỳ có loại hàu (hoặc đợt ươm, hoặc đang được chọn loại hàu) bắt buộc sản lượng mục tiêu;
 * chu kỳ cũ không có loại hàu giữ cách sửa cũ, sản lượng mục tiêu để trống được.
 */
export const cycleHasKind = (cycle: CycleView | null, draft: CycleDraft) => !cycle || !!cycle.productId || !!cycle.nurseryBatchId || !!draft.productId;

/** Lỗi của phiếu chu kỳ trước khi gửi; chuỗi rỗng là hợp lệ. `cycle` là chu kỳ đang sửa, null khi bắt đầu chu kỳ mới. */
export function cycleDraftError(draft: CycleDraft, cycle: CycleView | null): string {
  const withKind = cycleHasKind(cycle, draft);
  if (!cycle && !draft.productId) return "Chọn loại hàu mà bè sẽ nuôi.";
  if (!draft.startDate) return "Chọn ngày bắt đầu nuôi.";
  if (draft.startDate > todayIso()) return "Ngày bắt đầu không được sau hôm nay.";
  if (withKind || draft.targetYieldKg.trim()) {
    const kg = parseNumber(draft.targetYieldKg);
    if (kg === null || kg <= 0) return withKind ? "Nhập sản lượng mục tiêu (kg) lớn hơn 0." : "Sản lượng mục tiêu phải lớn hơn 0, hoặc để trống.";
  }
  if (draft.note.trim().length > CULTIVATION_LIMITS.cycleNote) return `Ghi chú tối đa ${CULTIVATION_LIMITS.cycleNote} ký tự.`;
  if (draft.photos.length > CULTIVATION_LIMITS.planPhotos) return `Tối đa ${CULTIVATION_LIMITS.planPhotos} ảnh kế hoạch.`;
  return "";
}

/** Số gửi trong multipart: dấu chấm thập phân, không phân cách nghìn. */
const formNumber = (text: string) => String(parseNumber(text));

/**
 * Máy chủ chỉ nhận ảnh JPEG hoặc PNG tối đa 10 MB, đọc theo nội dung tệp: ảnh loại khác hoặc quá lớn được vẽ lại thành JPEG, ảnh đã hợp lệ giữ nguyên.
 */
function planPhoto(photo: Blob): Promise<Blob> {
  const accepted = photo.type === "" || photo.type === "image/jpeg" || photo.type === "image/png";
  return shrinkImage(photo, accepted ? CULTIVATION_LIMITS.photoBytes : 0, 2560);
}

/**
 * CYCLE-01.0: bắt đầu chu kỳ "bè nuôi loại hàu nào từ ngày nào" (multipart): loại hàu và sản lượng mục tiêu bắt buộc; không chọn ngày thì bắt đầu hôm nay;
 * ghi chú và 0 đến 3 ảnh kế hoạch không bắt buộc. Kế hoạch không còn số mảnh giống dự kiến và ngày dự kiến thu hoạch.
 */
export async function startCycle(raftId: string, draft: CycleDraft) {
  const form = new FormData();
  form.append("productId", draft.productId);
  form.append("targetYieldKg", formNumber(draft.targetYieldKg));
  if (draft.startDate) form.append("startDate", draft.startDate);
  if (draft.note.trim()) form.append("note", draft.note.trim());
  for (const photo of draft.photos) appendPhoto(form, "photos", await planPhoto(photo));
  return api<CycleStarted>(`/api/rafts/${raftId}/cultivation-cycles`, { method: "POST", form });
}

/**
 * CYCLE-01.1. Chu kỳ có loại hàu: ngày bắt đầu, sản lượng mục tiêu, ghi chú (để trống là xóa) và, khi chưa có phiên thả giống, loại hàu. Chu kỳ cũ không có
 * loại hàu: sản lượng mục tiêu để trống là xóa nó, còn lượng giống dự kiến đã lưu được gửi lại nguyên vẹn.
 */
export function editCycle(cycle: CycleView, draft: CycleDraft) {
  const withKind = cycleHasKind(cycle, draft);
  const body = withKind
    ? {
        startDate: draft.startDate || null,
        targetYieldKg: parseNumber(draft.targetYieldKg),
        note: draft.note.trim(),
        productId: draft.productId && draft.productId !== cycle.productId ? draft.productId : null,
        rowVersion: cycle.rowVersion,
      }
    : {
        startDate: draft.startDate || null,
        // Chu kỳ cũ chưa có loại hàu: máy chủ vẫn đọc ước tính này, bỏ nó đi là xóa dữ liệu đã lưu nên gửi lại đúng giá trị đang có.
        expectedSeedQuantity: cycle.expectedSeedQuantity,
        targetYieldKg: parseNumber(draft.targetYieldKg),
        rowVersion: cycle.rowVersion,
      };
  return api<CycleSaved>(`/api/cultivation-cycles/${cycle.id}`, { method: "PUT", body });
}

/** CYCLE-01.2: xóa chu kỳ bắt đầu nhầm, khi chưa có bản ghi nào. */
export const cancelCycle = (cycle: CycleView) =>
  api<void>(`/api/cultivation-cycles/${cycle.id}/cancel`, { method: "POST", body: { rowVersion: cycle.rowVersion } });

/** CYCLE-06 bước 1, 2, 4: tổng kết nếu đóng hôm nay và có phải đóng sớm không. */
export const closePreview = (cycleId: string) => api<CycleClosePreview>(`/api/cultivation-cycles/${cycleId}/close/preview`);

/** CYCLE-06: đóng hôm nay với đánh giá. Quản lý vùng đóng sớm phải xác nhận Chủ HTX đã đồng ý. */
export const closeCycle = (cycleId: string, assessment: string, rowVersion: string, ownerApproved: boolean) =>
  api<CycleClosed>(`/api/cultivation-cycles/${cycleId}/close`, { method: "POST", body: { assessment: assessment.trim(), rowVersion, ownerApproved } });

// ---- Thả giống (CYCLE-02)

/** Các lô giống chọn được: lô mua cho chính bè này trước. */
export const seedLots = (raftId: string) => api<SeedLotList>(`/api/rafts/${raftId}/seed-lots`);

/** Màn Thả giống của một chu kỳ: các luống, các phiên và tổng theo lô giống. */
export const seedingList = (cycleId: string) => api<SeedingList>(`/api/cultivation-cycles/${cycleId}/seeding-records`);

/** Các luống của bè hôm nay và chu kỳ đang mở (CYCLE-05), để ghi phiên thả giống đầu tiên trên bè chưa có chu kỳ. */
export const raftProgress = (raftId: string) => api<RaftProgress>(`/api/rafts/${raftId}/progress`);

/**
 * Lỗi của phiếu thả giống trước khi gửi; chuỗi rỗng là hợp lệ. `cycleStart` rỗng khi bè chưa có chu kỳ; `isNew`: phiên mới, bắt buộc có ảnh;
 * `fromNursery`: giống lấy từ đợt ươm nên không chọn lô giống; `limits`: phần còn thả được của từng luống.
 */
export function seedingDraftError(draft: SeedingDraft, opts: SeedingDraftContext): string {
  if (!draft.seedingDate) return "Chọn ngày thả giống.";
  if (draft.seedingDate > todayIso()) return "Ngày thả giống không được sau hôm nay.";
  if (opts.cycleStart && draft.seedingDate < opts.cycleStart) return "Ngày thả giống không được trước ngày bắt đầu chu kỳ.";
  if (!opts.fromNursery && !draft.seedLotId) return "Chọn lô giống đã thả.";
  if (draft.laneNumbers.length === 0) return "Chọn ít nhất một luống đã thả giống.";
  const typed = (n: number) => !!(draft.percents[n] ?? "").trim();
  const percents = lanePercentsError(draft.laneNumbers.filter((n) => typed(n) || !opts.optional.includes(n)), draft.percents, opts.limits, "thả");
  if (percents) return percents;
  const quantity = parseNumber(draft.quantity);
  if (quantity === null || quantity <= 0) return opts.fromNursery ? "Số mảnh lấy hôm nay phải lớn hơn 0." : "Lượng giống phải lớn hơn 0.";
  if (opts.isNew && draft.photos.length === 0) return "Chụp ít nhất một ảnh tại bè.";
  if (draft.photos.length > SEEDING_PHOTOS) return `Một phiên có tối đa ${SEEDING_PHOTOS} ảnh.`;
  if (draft.photos.some((p) => p.size > CULTIVATION_LIMITS.photoBytes)) return "Mỗi ảnh tối đa 10 MB. Bỏ ảnh quá lớn rồi chụp lại.";
  return "";
}

/**
 * Máy chủ nhận phiên thả giống dạng multipart: mỗi luống một trường `laneNumbers`, phần trăm từng luống trong một trường `lanePercents` (JSON, các luống đã nhập;
 * luống để trống khi sửa phiên thì giữ phần cũ). Giống lấy từ đợt ươm thì không gửi `seedLotId`: máy chủ dùng lô của đợt ươm, lô khác bị từ chối (PLAN_MISMATCH).
 */
function seedingForm(draft: SeedingDraft, overPlanReason: string | null) {
  const form = new FormData();
  form.append("seedingDate", draft.seedingDate);
  if (draft.seedLotId) form.append("seedLotId", draft.seedLotId);
  draft.laneNumbers.forEach((lane) => form.append("laneNumbers", String(lane)));
  const typed = draft.laneNumbers.filter((n) => (draft.percents[n] ?? "").trim());
  if (typed.length) form.append("lanePercents", lanePercentsJson(typed, draft.percents));
  form.append("quantity", formNumber(draft.quantity));
  if (overPlanReason !== null) {
    form.append("confirmOverPlan", "true");
    form.append("overPlanReason", overPlanReason.trim());
  }
  return form;
}

/**
 * CYCLE-02.0: một phiên thả giống ghi từ kế hoạch ngày làm Thả giống của bè (`workDayPlanId`), qua đường của bè: bè có chu kỳ đang mở thì phiên vào chu kỳ đó;
 * bè chưa có chu kỳ thì lần lưu này mở chu kỳ theo loại hàu của đợt ươm nguồn của kế hoạch (`cycleStarted`). Ngày, đợt ươm, người phụ trách và đội làm việc
 * là của kế hoạch; kế hoạch hoàn thành khi phiên được lưu. `overPlanReason` khác null: người dùng đồng ý vượt lượng giống dự kiến (xem `seedingOverPlanOf`).
 */
export const recordSeeding = (raftId: string, draft: SeedingDraft, workDayPlanId: string, overPlanReason: string | null = null) => {
  const form = seedingForm(draft, overPlanReason);
  form.append("workDayPlanId", workDayPlanId);
  draft.photos.forEach((photo) => appendPhoto(form, "photos", photo));
  return api<SeedingRecordSaved>(`/api/rafts/${raftId}/seeding-records`, { method: "POST", form });
};

/** CYCLE-02.2: sửa phiên, kèm lý do. Không gửi ảnh nên ảnh cũ giữ nguyên; luống không nêu phần trăm thì giữ phần cũ. */
export const correctSeeding = (record: SeedingRecordView, draft: SeedingDraft, reason: string, overPlanReason: string | null = null) => {
  const form = seedingForm(draft, overPlanReason);
  form.append("reason", reason.trim());
  form.append("rowVersion", record.rowVersion);
  return api<SeedingRecordSaved>(`/api/seeding-records/${record.id}`, { method: "PUT", form });
};

/** CYCLE-02.2: xóa phiên, kèm lý do. */
export const removeSeeding = (record: SeedingRecordView, reason: string) =>
  api<void>(`/api/seeding-records/${record.id}/remove`, { method: "POST", body: { reason: reason.trim(), rowVersion: record.rowVersion } });

/** CYCLE-02.1 bước 2: số luống còn chưa thả trước khi đánh dấu thả giống xong. */
export const completionPreview = (cycleId: string) => api<SeedingCompletionPreview>(`/api/cultivation-cycles/${cycleId}/seeding-complete/preview`);

/**
 * CYCLE-02.1: đánh dấu thả giống xong, một lần cho mỗi chu kỳ; báo Chủ HTX. Chưa luống nào có giống thì cần `confirmEmpty` (409 MSG-CYCLE-01 nếu thiếu);
 * còn người trong đội chưa chấm công ra thì 409 MSG-LABOR-37, chỉ Chủ HTX gửi lại được với `ownerApproved` và lý do.
 */
export const completeSeeding = (cycleId: string, body: MarkSeedingComplete) =>
  api<unknown>(`/api/cultivation-cycles/${cycleId}/seeding-complete`, { method: "POST", body: { ...body, approvalReason: body.approvalReason?.trim() || null } });

// ---- Nhật ký nuôi (CYCLE-04)

/** Các nhật ký của chu kỳ, kèm link ảnh có hạn. */
export const listLogs = (cycleId: string) => api<CultivationLogView[]>(`/api/cultivation-cycles/${cycleId}/cultivation-logs`);

/** Các nhật ký của bè qua mọi chu kỳ, kể cả lúc bè không có chu kỳ. */
export const listRaftLogs = (raftId: string) => api<CultivationLogView[]>(`/api/rafts/${raftId}/cultivation-logs`);

/** Nhật ký của mọi bè trong các vùng được xem, lần đi bè mới nhất trước. */
export const searchLogs = (query: CultivationLogQuery, page: number) => api<CultivationLogPage>(`/api/cultivation-logs${queryString({ ...query, page, pageSize: 20 })}`);

/** Lỗi của phiếu nhật ký trước khi gửi; chuỗi rỗng là hợp lệ. */
export function logDraftError(draft: CultivationLogDraft, cycleStart: string): string {
  if (!draft.visitDate) return "Chọn ngày đi kiểm tra bè.";
  if (draft.visitDate > todayIso()) return "Ngày kiểm tra không được sau hôm nay.";
  if (draft.visitDate < cycleStart) return "Ngày kiểm tra không được trước ngày bắt đầu chu kỳ.";
  if (draft.notes.length > CULTIVATION_LIMITS.notes) return `Ghi chú tối đa ${CULTIVATION_LIMITS.notes} ký tự.`;
  const photos = draft.keepPhotos.length + draft.newPhotos.length;
  if (photos === 0) return "Chụp ít nhất một ảnh bè.";
  if (photos > CULTIVATION_LIMITS.photos) return `Một nhật ký có tối đa ${CULTIVATION_LIMITS.photos} ảnh.`;
  if (draft.newPhotos.some((p) => p.size > CULTIVATION_LIMITS.photoBytes)) return "Mỗi ảnh tối đa 10 MB. Bỏ ảnh quá lớn rồi chụp lại.";
  return "";
}

function logForm(draft: CultivationLogDraft) {
  const form = new FormData();
  form.append("visitDate", draft.visitDate);
  form.append("logType", draft.logType);
  if (draft.notes.trim()) form.append("notes", draft.notes.trim());
  draft.newPhotos.forEach((photo) => appendPhoto(form, "photos", photo));
  return form;
}

/** CYCLE-04.0: ngày đi bè, ghi chú và 1 đến 10 ảnh; báo Chủ HTX. */
export const recordLog = (cycleId: string, draft: CultivationLogDraft) =>
  api<CultivationLogSaved>(`/api/cultivation-cycles/${cycleId}/cultivation-logs`, { method: "POST", form: logForm(draft) });

/** Ghi nhật ký cho bè; ngày đi bè quyết định nhật ký thuộc chu kỳ nào, hoặc không thuộc chu kỳ nào. */
export const recordRaftLog = (raftId: string, draft: CultivationLogDraft) =>
  api<CultivationLogSaved>(`/api/rafts/${raftId}/cultivation-logs`, { method: "POST", form: logForm(draft) });

/** CYCLE-04.1: ảnh cũ không giữ lại thì bị xóa; cần lý do. */
export function correctLog(log: CultivationLogView, draft: CultivationLogDraft, reason: string) {
  const form = logForm(draft);
  if (!draft.notes.trim()) form.append("notes", "");
  draft.keepPhotos.forEach((photo) => form.append("keepPhotoKeys", photo.key));
  form.append("reason", reason.trim());
  return api<CultivationLogSaved>(`/api/cultivation-logs/${log.id}`, { method: "PUT", form });
}

/** CYCLE-04.1: xóa nhật ký và ảnh, kèm lý do. */
export const removeLog = (log: CultivationLogView, reason: string) =>
  api<void>(`/api/cultivation-logs/${log.id}/remove`, { method: "POST", body: { reason: reason.trim() } });
