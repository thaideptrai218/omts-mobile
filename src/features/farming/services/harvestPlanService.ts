import type {
  EligibleRaft,
  EligibleRafts,
  HarvestCrewSuggestions,
  HarvestPlan,
  HarvestPlanLine,
  HarvestPlanLineDraft,
  HarvestPlanListItem,
  HarvestPlanOrderDraft,
  HarvestPlanSaved,
  HarvestPlanStep,
  HarvestPlansToHarvest,
  PlanDayTime,
  PlanHarvestDraft,
  PlanHarvestSaved,
  RaftHarvestLane,
  RaftHarvestLanes,
  SaveHarvestPlan,
} from "@/features/farming/models/HarvestPlan";
import type { Paged } from "@/models/Pagination";

import { api } from "@/services/httpClient";
import { parseNumber } from "@/utils/format";
import { appendPhoto } from "@/utils/imageFile";

/** Mã trạng thái kế hoạch thu hoạch trong danh mục Status của backend. */
export const PLAN_STATUS = { draft: 4201, assigned: 4202, harvesting: 4203, completed: 4204, cancelled: 4205, received: 4206, handedOver: 4207 } as const;

/** Tối đa 3 ảnh tại bè, mỗi ảnh 10 MB; ảnh không bắt buộc (chốt 26/11/2026). */
export const HARVEST_LIMITS = { photos: 3, photoBytes: 10 * 1024 * 1024, maxCages: 100000 } as const;

/** Kế hoạch người dùng đang thực hiện được: đã giao, đã nhận hoặc đang thu, trong các vùng người đó được ghi thu hoạch. */
export const assignedHarvestPlans = () => api<HarvestPlansToHarvest>("/api/harvest-plans/assigned");

/** Danh sách kế hoạch theo trạng thái (Chủ HTX xem kế hoạch đã bàn giao để hoàn thành). */
export function listHarvestPlans(statusIds: number[], page = 1) {
  const status = statusIds.map((id) => `statusIds=${id}`).join("&");
  return api<Paged<HarvestPlanListItem>>(`/api/harvest-plans?${status}&page=${page}&pageSize=20`);
}

/** Kế hoạch thu hoạch phục vụ một đơn hàng (đơn được tạo khi thương lái gửi yêu cầu mua). */
export const harvestPlansOfOrder = (salesOrderId: string) =>
  api<Paged<HarvestPlanListItem>>(`/api/harvest-plans?salesOrderId=${encodeURIComponent(salesOrderId)}&page=1&pageSize=20`);

export const getHarvestPlan = (id: string) => api<HarvestPlan>(`/api/harvest-plans/${id}`);

/**
 * Kế hoạch của đơn đã đủ người để nhận đơn (quyết định 29/11/2026, như bản web): có ít nhất một kế hoạch chưa hủy và mọi kế hoạch đó đủ người ở mọi bè.
 * Kế hoạch chưa chốt (Phiếu tạm) đủ người cũng tính; backend vẫn kiểm tra lại khi nhận đơn.
 */
export function orderPlansStaffed(plans: HarvestPlanListItem[]): boolean {
  const live = plans.filter((p) => p.statusId !== PLAN_STATUS.cancelled);
  return live.length > 0 && live.every((p) => !!p.staffing?.ready);
}

/** Ngày ("2026-11-30") và giờ ("07:00") theo giờ HTX (+07:00) của một thời điểm server trả về, dù server ghi theo múi giờ nào. */
export function vnDayTime(iso: string): PlanDayTime {
  const vn = new Date(new Date(iso).getTime() + 7 * 3600 * 1000).toISOString();
  return { day: vn.slice(0, 10), time: vn.slice(11, 16) };
}

/** Mẫu kế hoạch mới từ một đơn: giờ nhận hàng và số lồng của từng sản phẩm. 409 khi đơn đã xong hoặc đã hủy. */
export const harvestPlanOrderDraft = (orderId: string) => api<HarvestPlanOrderDraft>(`/api/harvest-plans/order-draft/${orderId}`);

/** Các bè lập kế hoạch thu được, mọi vùng. */
export const eligibleRafts = () => api<EligibleRafts>("/api/harvest-plans/eligible-rafts");

/** Lưu kế hoạch mới (Phiếu tạm); backend tạo kế hoạch ngày làm cho từng bè để mời người. */
export const createHarvestPlan = (body: SaveHarvestPlan) => api<HarvestPlanSaved>("/api/harvest-plans", { method: "POST", body });

/** Bè chọn được cho đơn: nuôi một sản phẩm của đơn (không biết sản phẩm của đơn thì bè nào cũng được). */
export const raftFitsOrder = (raft: EligibleRaft, productIds: string[]) => productIds.length === 0 || (!!raft.product && productIds.includes(raft.product.id));

/** Số lồng tối đa 2 chữ số thập phân, lớn hơn 0 (0,5 là nửa lồng). */
const cagesOk = (n: number) => n > 0 && n <= HARVEST_LIMITS.maxCages && Math.abs(Math.round(n * 100) - n * 100) < 1e-6;

/** Lỗi của form lập kế hoạch, theo câu của bản web; rỗng khi hợp lệ. Số lồng dự kiến để trống được. */
export function harvestPlanFormError(day: string, time: string, lines: HarvestPlanLineDraft[]): string {
  if (!day || !time) return "Chọn ngày và giờ dự kiến thu.";
  if (lines.length === 0) return "Thêm ít nhất một bè.";
  for (const [i, line] of lines.entries()) {
    if (!line.raftId) return `Bè ${i + 1}: chọn bè.`;
    if (lines.findIndex((l) => l.raftId === line.raftId) !== i) return `Bè ${i + 1}: bè đã có ở dòng khác của kế hoạch.`;
    const cages = line.cages.trim() ? parseNumber(line.cages) : null;
    if (line.cages.trim() && (cages === null || !cagesOk(cages))) return `Bè ${i + 1}: lồng dự kiến phải lớn hơn 0 và có tối đa 2 số lẻ (được nhập 0,5).`;
    const people = parseNumber(line.people);
    if (people === null || !Number.isInteger(people) || people < 1 || people > 500) return `Bè ${i + 1}: số người cần phải từ 1 đến 500.`;
  }
  return "";
}

/** Thân `POST api/harvest-plans` từ form: giờ theo giờ HTX (+07:00), dòng không kèm luống, người phụ trách để trống thì backend chọn Quản lý vùng. */
export function harvestPlanBody(orderId: string, day: string, time: string, note: string, lines: HarvestPlanLineDraft[]): SaveHarvestPlan {
  return {
    code: null,
    plannedAt: `${day}T${time}:00+07:00`,
    note: note.trim() || null,
    salesOrderIds: [orderId],
    lines: lines.map((l) => ({
      raftId: l.raftId,
      laneNumbers: [],
      expectedCageCount: l.cages.trim() ? parseNumber(l.cages) : null,
      note: null,
      requiredPeople: parseNumber(l.people) ?? 1,
      ...(l.responsible ? { responsibleAccountId: l.responsible } : {}),
    })),
  };
}

/** Chốt kế hoạch, và các bước của kế hoạch cũ (nhận, bàn giao, hoàn thành): backend kiểm tra trạng thái và phiên bản bản ghi. */
export const stepHarvestPlan = (plan: HarvestPlan, step: HarvestPlanStep) =>
  api<HarvestPlanSaved>(`/api/harvest-plans/${plan.id}/${step}`, { method: "POST", body: { rowVersion: plan.rowVersion } });

/** "Không thu" một số luống của bè, kèm lý do (Chủ HTX được báo). Trả về kế hoạch sau khi đổi. */
export const skipPlanLanes = (planId: string, lineId: string, laneNumbers: number[], reason: string) =>
  api<HarvestPlan>(`/api/harvest-plans/${planId}/lines/${lineId}/skip-lanes`, { method: "POST", body: { laneNumbers, reason: reason.trim() } });

/** Thu lại các luống đã bỏ, khi bè chưa có lô. Trả về kế hoạch sau khi đổi. */
export const unskipPlanLanes = (planId: string, lineId: string, laneNumbers: number[]) =>
  api<HarvestPlan>(`/api/harvest-plans/${planId}/lines/${lineId}/unskip-lanes`, { method: "POST", body: { laneNumbers } });

/** Nhân viên được phân công làm ở bè trong ngày: gợi ý người thu. */
export const crewSuggestions = (raftId: string, date: string) =>
  api<HarvestCrewSuggestions>(`/api/rafts/${raftId}/crew-suggestions?date=${date}`);

/** Các luống của bè hôm nay, để chọn luống khi ghi nhận thu (cùng nguồn với bản web). */
export const raftHarvestLanes = (raftId: string) => api<RaftHarvestLanes>(`/api/rafts/${raftId}/harvest-lots`);

/** Mã trạng thái luống đã gỡ khỏi bè. */
const LANE_REMOVED = 2002;

/** Lý do luống không chọn được, viết để đứng sau "Luống 5, 7:". */
const REASON_TEXT: Record<string, string> = {
  NoOpenCycle: "bè chưa có chu kỳ đang nuôi.",
  ReadOnly: "chu kỳ đang ở chế độ chỉ xem.",
  NoPermission: "bạn chưa được phân quyền thu hoạch ở vùng này.",
  NotSeeded: "chưa thả giống.",
  AlreadyHarvested: "đã thu xong.",
  LaneRemoved: "đã ngừng hoạt động.",
  LaneDamaged: "đang hỏng, cần sửa trước khi thu.",
  LaneOutOfService: "đã ngừng hoạt động.",
};

/**
 * Vì sao luống không chọn được cho lô này; null khi chọn được. Theo thứ tự của bản web: ngừng hoạt động, hỏng, rồi lý do của backend. Dòng kế hoạch cũ
 * có danh sách luống thì chỉ chọn trong các luống đó (luống khác backend trả MSG-PLAN-01); dòng mới không có luống thì chọn luống nào của bè cũng được.
 */
export function laneBlockReason(lane: RaftHarvestLane, line: HarvestPlanLine): string | null {
  if (lane.statusId === LANE_REMOVED || lane.isOutOfService || lane.state === "OutOfService") return REASON_TEXT.LaneOutOfService;
  if (lane.isDamaged) return REASON_TEXT.LaneDamaged;
  const planned = line.lanes.filter((l) => l.state === "Planned").map((l) => l.laneNumber);
  if (line.lanes.length > 0 && !planned.includes(lane.laneNumber)) return "không thuộc kế hoạch của bè này.";
  return lane.canHarvest ? null : (lane.reasonCode && REASON_TEXT[lane.reasonCode]) || "chưa thu được lúc này.";
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Phần trăm của luống còn thu được: 100 trừ phần các lô trước đã thu. */
export const remainingPercent = (lane: RaftHarvestLane) => Math.min(100, Math.max(0, round2(100 - (lane.harvestedPercent ?? 0))));

/** Số cho ô nhập: dấu phẩy thập phân như người dùng gõ. */
export const numberInput = (n: number) => String(n).replace(".", ",");

/** Lỗi của form ghi nhận thu, bằng tiếng Việt; rỗng khi hợp lệ. `remaining` là phần trăm còn thu được của từng luống. */
export function planHarvestError(draft: PlanHarvestDraft, remaining: Record<number, number>): string {
  if (draft.lanes.length === 0) return "Chọn ít nhất một luống thu trong chuyến này.";
  for (const lane of draft.lanes) {
    const text = (draft.percents[lane] ?? "").trim();
    if (!text) continue;
    const percent = parseNumber(text);
    if (percent === null || percent <= 0 || percent > 100 || Math.abs(Math.round(percent * 100) - percent * 100) > 1e-6)
      return `Phần trăm của luống ${lane} phải lớn hơn 0 và tối đa 100, tối đa 2 chữ số thập phân.`;
    const left = remaining[lane];
    if (left !== undefined && left > 0 && percent > left) return `Luống ${lane} chỉ còn ${numberInput(left)}% có thể thu.`;
  }
  const cages = parseNumber(draft.cageCount);
  if (cages === null || cages <= 0 || cages > HARVEST_LIMITS.maxCages || Math.abs(Math.round(cages * 100) - cages * 100) > 1e-6)
    return "Nhập số lồng đã thu lớn hơn 0, tối đa 2 chữ số thập phân (0,5 là nửa lồng).";
  if (draft.estimatedKg.trim()) {
    const kg = parseNumber(draft.estimatedKg);
    if (kg === null || kg <= 0) return "Khối lượng ước tính phải lớn hơn 0, hoặc để trống.";
  }
  if (draft.photos.length > HARVEST_LIMITS.photos) return `Tối đa ${HARVEST_LIMITS.photos} ảnh.`;
  if (draft.photos.some((p) => p.size > HARVEST_LIMITS.photoBytes)) return "Mỗi ảnh tối đa 10 MB. Bỏ ảnh quá lớn rồi chụp lại.";
  return "";
}

/**
 * Ghi nhận thu một bè theo dòng kế hoạch (`POST api/rafts/{raftId}/harvest-lots` có `harvestPlanLineId`), như bản web: luống thu lặp `laneNumbers`,
 * luống thu hết lặp `finishedLaneNumbers`, phần trăm từng luống là một chuỗi JSON `lanePercents` ({"1":100}); sản phẩm theo chu kỳ nuôi của bè; lô mới
 * ở trạng thái "Chờ cân". Dòng có kế hoạch ngày làm thì gửi `workDayPlanId` và người thu lấy theo kế hoạch đó (không gửi `crew`). Số dùng dấu chấm thập phân.
 */
export function recordPlanHarvest(line: HarvestPlanLine, draft: PlanHarvestDraft) {
  const form = new FormData();
  form.append("harvestPlanLineId", line.id);
  draft.lanes.forEach((lane) => form.append("laneNumbers", String(lane)));
  draft.finished.filter((lane) => draft.lanes.includes(lane)).forEach((lane) => form.append("finishedLaneNumbers", String(lane)));
  const percents = Object.fromEntries(
    draft.lanes.flatMap((lane) => {
      const percent = parseNumber(draft.percents[lane] ?? "");
      return percent === null ? [] : [[String(lane), percent]];
    }),
  );
  if (Object.keys(percents).length) form.append("lanePercents", JSON.stringify(percents));
  form.append("cageCount", String(parseNumber(draft.cageCount)));
  const kg = draft.estimatedKg.trim() ? parseNumber(draft.estimatedKg) : null;
  if (kg !== null) form.append("estimatedKg", String(kg));
  if (line.workPlan) form.append("workDayPlanId", line.workPlan.id);
  else draft.crew.forEach((id) => form.append("crew", id));
  draft.photos.forEach((photo) => appendPhoto(form, "photos", photo));
  return api<PlanHarvestSaved>(`/api/rafts/${line.raftId}/harvest-lots`, { method: "POST", form });
}
