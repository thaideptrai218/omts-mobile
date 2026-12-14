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
  HarvestPlansToHarvest,
  OrderForPlan,
  PlanDayTime,
  PlanHarvestDraft,
  PlanHarvestSaved,
  PlanOrderNeeds,
  RaftHarvestLane,
  RaftHarvestLanes,
  SaveHarvestPlan,
  ShortWorkDayPlan,
  UpdateHarvestPlan,
} from "@/features/farming/models/HarvestPlan";
import type { Paged } from "@/models/Pagination";

import { harvestLinesError, MAX_PLAN_CAGES, newHarvestLine } from "@/features/farming/utils/harvestLines";
import { lanePercentsError, lanePercentsJson } from "@/features/farming/utils/lanePercents";
import { ApiError, isApiError } from "@/services/errors";
import { api } from "@/services/httpClient";
import { parseNumber } from "@/utils/format";
import { appendPhoto } from "@/utils/imageFile";

/** Mã trạng thái kế hoạch thu hoạch trong danh mục Status của backend. */
export const PLAN_STATUS = { draft: 4201, assigned: 4202, harvesting: 4203, completed: 4204, cancelled: 4205, received: 4206, handedOver: 4207 } as const;

/** Tối đa 3 ảnh tại bè, mỗi ảnh 10 MB; ảnh không bắt buộc (chốt 26/11/2026). */
export const HARVEST_LIMITS = { photos: 3, photoBytes: 10 * 1024 * 1024, maxCages: MAX_PLAN_CAGES } as const;

/** Kế hoạch người dùng đang thực hiện được: đã giao, đã nhận hoặc đang thu, trong các vùng người đó được ghi thu hoạch. */
export const assignedHarvestPlans = () => api<HarvestPlansToHarvest>("/api/harvest-plans/assigned");

/** Danh sách kế hoạch theo trạng thái. */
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

/** Đơn để lập hay gắn vào kế hoạch, kèm kế hoạch chưa hủy đơn đang có. */
export async function orderForPlan(orderId: string): Promise<OrderForPlan> {
  const [draft, plans] = await Promise.all([harvestPlanOrderDraft(orderId), harvestPlansOfOrder(orderId)]);
  const plan = plans.items.find((p) => p.statusId !== PLAN_STATUS.cancelled);
  return { draft, planId: plan?.id ?? null, planCode: plan?.code ?? null };
}

/** Mã trạng thái đơn hàng của backend: phiếu tạm và đang giao thì còn quy ra lồng được; đã hủy thì không cần thu. */
const ORDER_OPEN = [4401, 4402];
const ORDER_CANCELLED = 4404;

/** Cần thu của các đơn đang gắn với kế hoạch (chỉ Chủ HTX). Đơn đã hủy không tính; đơn đã hoàn thành, kể cả vừa hoàn thành lúc đang đọc (409), ghi vào `closed`. */
export async function planOrderNeeds(plan: HarvestPlan): Promise<PlanOrderNeeds> {
  const orders = plan.orders.filter((o) => o.statusId !== ORDER_CANCELLED);
  const drafts = await Promise.all(orders.map(async (order) => {
    if (!ORDER_OPEN.includes(order.statusId)) return order.code;
    try {
      return await harvestPlanOrderDraft(order.id);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) return order.code;
      throw error;
    }
  }));
  return { drafts: drafts.filter((d) => typeof d !== "string"), closed: drafts.filter((d) => typeof d === "string") };
}

/** Các bè lập kế hoạch thu được, mọi vùng. */
export const eligibleRafts = () => api<EligibleRafts>("/api/harvest-plans/eligible-rafts");

/** Lưu kế hoạch mới (Phiếu tạm); backend tạo kế hoạch ngày làm cho từng bè để mời người. */
export const createHarvestPlan = (body: SaveHarvestPlan) => api<HarvestPlanSaved>("/api/harvest-plans", { method: "POST", body });

/** Sửa kế hoạch đang mở (thay toàn bộ); 409 MSG06 khi máy khác vừa sửa, MSG-PLAN-03 khi bè vừa ghi lô. */
export const updateHarvestPlan = (id: string, body: UpdateHarvestPlan) => api<HarvestPlanSaved>(`/api/harvest-plans/${id}`, { method: "PUT", body });

/** Hủy kế hoạch chưa có lô nào, kèm lý do; người của các bè được báo hủy lịch. */
export const cancelHarvestPlan = (plan: HarvestPlan, reason: string) =>
  api<HarvestPlanSaved>(`/api/harvest-plans/${plan.id}/cancel`, { method: "POST", body: { reason: reason.trim(), rowVersion: plan.rowVersion } });

/** Các chuyến thu hoạch còn mở (phiếu tạm, đã chốt, đang thu) để gắn thêm đơn. */
export const openHarvestPlans = () => listHarvestPlans([PLAN_STATUS.draft, PLAN_STATUS.assigned, PLAN_STATUS.harvesting]);

/** Bè chọn được cho đơn: nuôi một sản phẩm của đơn (không biết sản phẩm của đơn thì bè nào cũng được). */
export const raftFitsOrder = (raft: EligibleRaft, productIds: string[]) => productIds.length === 0 || (!!raft.product && productIds.includes(raft.product.id));

/** Lỗi của form lập kế hoạch, theo câu của bản web; rỗng khi hợp lệ. Số lồng dự kiến để trống được. */
export function harvestPlanFormError(day: string, time: string, lines: HarvestPlanLineDraft[]): string {
  if (!day || !time) return "Chọn ngày và giờ dự kiến thu.";
  if (lines.length === 0) return "Thêm ít nhất một bè.";
  return harvestLinesError(lines);
}

/** Thân `POST api/harvest-plans` từ form: giờ theo giờ HTX (+07:00), dòng không kèm luống, người phụ trách để trống thì backend chọn Quản lý vùng. */
export function harvestPlanBody(orderIds: string[], day: string, time: string, note: string, lines: HarvestPlanLineDraft[]): SaveHarvestPlan {
  return {
    code: null,
    plannedAt: `${day}T${time}:00+07:00`,
    note: note.trim() || null,
    salesOrderIds: orderIds,
    lines: lines.map((l) => newHarvestLine(l, l.note?.trim() || null)),
  };
}

/**
 * Chốt kế hoạch (`POST api/harvest-plans/{id}/confirm`): backend kiểm tra trạng thái và phiên bản bản ghi. Chốt khi còn bè chưa đủ người thì máy chủ trả 409
 * CONFIRM_SHORT kèm các bè thiếu (`shortPlansOf`); Chủ HTX đồng ý thì gửi lại với `confirmShort`. Nhận, bàn giao, hoàn thành không còn: kế hoạch đã chốt ghi
 * nhận thu ngay và tự hoàn thành khi mọi bè xong (máy chủ trả 409 HARVEST_PLAN_AUTOMATIC cho các bước đó).
 */
export const confirmHarvestPlan = (plan: HarvestPlan, confirmShort = false) =>
  api<HarvestPlanSaved>(`/api/harvest-plans/${plan.id}/confirm`, { method: "POST", body: confirmShort ? { rowVersion: plan.rowVersion, confirmShort } : { rowVersion: plan.rowVersion } });

/** Các bè còn thiếu người khi chốt kế hoạch (409, `reasonCode` CONFIRM_SHORT); null khi lỗi không phải lỗi này. */
export function shortPlansOf(error: unknown): ShortWorkDayPlan[] | null {
  if (!isApiError(error) || error.details.reasonCode !== "CONFIRM_SHORT") return null;
  return Array.isArray(error.details.plans) ? (error.details.plans as ShortWorkDayPlan[]) : [];
}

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

/** Số cho ô nhập: dấu phẩy thập phân như người dùng gõ. */
export const numberInput = (n: number) => String(n).replace(".", ",");

/** Luống chọn trong chuyến mà chưa thu hết: các luống phải nhập "% đã thu trong chuyến này". */
export const partialLanes = (draft: Pick<PlanHarvestDraft, "lanes" | "finished">) => draft.lanes.filter((n) => !draft.finished.includes(n));

/** Lỗi của form ghi nhận thu, bằng tiếng Việt; rỗng khi hợp lệ. `limits`: phần còn thu được của từng luống (`harvestLimits`). */
export function planHarvestError(draft: PlanHarvestDraft, limits: Record<number, number>): string {
  if (draft.lanes.length === 0) return "Chọn ít nhất một luống thu trong chuyến này.";
  const percents = lanePercentsError(partialLanes(draft), draft.percents, limits, "thu");
  if (percents) return percents;
  const cages = parseNumber(draft.cageCount);
  if (cages === null || cages <= 0 || cages > HARVEST_LIMITS.maxCages || !Number.isInteger(cages)) return "Nhập số lồng nguyên; lồng vơi vẫn tính là 1 lồng.";
  if (draft.photos.length > HARVEST_LIMITS.photos) return `Tối đa ${HARVEST_LIMITS.photos} ảnh.`;
  if (draft.photos.some((p) => p.size > HARVEST_LIMITS.photoBytes)) return "Mỗi ảnh tối đa 10 MB. Bỏ ảnh quá lớn rồi chụp lại.";
  return "";
}

/**
 * Ghi nhận thu một bè theo dòng kế hoạch (`POST api/rafts/{raftId}/harvest-lots` có `harvestPlanLineId`), như bản web: luống thu lặp `laneNumbers`,
 * luống thu hết lặp `finishedLaneNumbers` (backend tự ghi phần còn lại của luống thu hết), luống chưa thu hết gửi "% đã thu trong chuyến này" trong một trường
 * `lanePercents` (JSON, chỉ các luống đó); sản phẩm theo chu kỳ nuôi của bè; lô mới ở trạng thái "Chờ cân". Chỉ gửi số lồng nguyên, không gửi kg ước tính: kg thật là số cân từng lồng. Dòng có kế hoạch ngày làm thì gửi
 * `workDayPlanId` và người thu lấy theo kế hoạch đó (không gửi `crew`).
 */
export function recordPlanHarvest(line: HarvestPlanLine, draft: PlanHarvestDraft) {
  const form = new FormData();
  form.append("harvestPlanLineId", line.id);
  draft.lanes.forEach((lane) => form.append("laneNumbers", String(lane)));
  draft.finished.filter((lane) => draft.lanes.includes(lane)).forEach((lane) => form.append("finishedLaneNumbers", String(lane)));
  const partial = partialLanes(draft);
  if (partial.length) form.append("lanePercents", lanePercentsJson(partial, draft.percents));
  form.append("cageCount", String(parseNumber(draft.cageCount)));
  if (line.workPlan) form.append("workDayPlanId", line.workPlan.id);
  else draft.crew.forEach((id) => form.append("crew", id));
  draft.photos.forEach((photo) => appendPhoto(form, "photos", photo));
  return api<PlanHarvestSaved>(`/api/rafts/${line.raftId}/harvest-lots`, { method: "POST", form });
}
