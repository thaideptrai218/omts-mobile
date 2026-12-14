import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { useEffect, useState } from "react";
import { Button, useSnackbar } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Facts } from "@/components/Facts/Facts";
import { Loadable } from "@/components/Loadable/Loadable";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { PlanAttendance } from "@/features/workforce/components/PlanAttendance/PlanAttendance";
import { PlanMembers } from "@/features/workforce/components/PlanMembers/PlanMembers";
import { PlanOutsiders } from "@/features/workforce/components/PlanOutsiders/PlanOutsiders";
import WorkDayPlanForm from "@/features/workforce/components/WorkDayPlanForm/WorkDayPlanForm";
import { PlanRecord } from "@/features/workforce/components/PlanRecord/PlanRecord";
import { cancelWorkDayPlan, completeWorkDayPlan, getWorkDayPlan, lockWorkDayPlan, unlockWorkDayPlan } from "@/features/workforce/services/workDayPlanService";
import {
  dayTime, NURSERY_ACTION_TEXT, planHours, planKindText, planShiftText, planStatus, shortfallOf, staffingWarning,
} from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { date, num } from "@/utils/format";
import "@/features/workforce/styles/workforce.scss";

/** "3/5 người, đủ người" hoặc "3/5 người, còn thiếu 2". */
function staffingText(plan: WorkDayPlan) {
  const s = plan.staffing;
  return `${s.present}/${s.required} người, ${s.full ? "đủ người" : `còn thiếu ${s.missing}`}`;
}

/** Số mảnh giống dự kiến của Thả giống; Ươm Bắt đầu tính theo đơn vị của lô giống (kế hoạch không gửi đơn vị) nên chỉ hiện số. */
function expectedText(plan: WorkDayPlan) {
  if (plan.expectedQuantity === null || plan.expectedQuantity === undefined) return null;
  return plan.kind === "Seeding" ? num(plan.expectedQuantity, "mảnh") : num(plan.expectedQuantity);
}

/**
 * Chi tiết kế hoạch ngày làm: thông tin chung, người tham gia, người thuê ngoài, điểm danh và ghi nhận. Mọi thao tác máy chủ
 * trả về cả kế hoạch; màn thay bản cũ và báo `onChanged` để danh sách tải lại khi quay về.
 *
 * Hai bước tách riêng (chốt 09/12/2026): "Chốt người" (máy chủ gọi là chốt lịch) khóa đội, lời mời đang chờ không thành công; rồi trong ngày
 * làm, "Bắt đầu ngày làm (mở mã vào ca)" ở mục Điểm danh mở mã QR vào ca. "Bỏ chốt người" mở lại để mời thêm.
 */
export default function WorkDayPlanDetail({ planId, editing, onEditing, onChanged }: {
  planId: string; editing: boolean; onEditing: (editing: boolean) => void; onChanged: (plan: WorkDayPlan) => void;
}) {
  const loaded = useLoad(() => getWorkDayPlan(planId), [planId]);
  const { busy, run } = useAction();
  const [completing, setCompleting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const { openSnackbar } = useSnackbar();
  // Số người còn thiếu khi hỏi chốt người (0 khi đủ người); null là hộp hỏi đang đóng.
  const [lockAsk, setLockAsk] = useState<number | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  const setPlan = (plan: WorkDayPlan) => loaded.setData(plan);
  // Báo màn chứa khi kế hoạch tải xong hoặc đổi ngày, để danh sách theo đúng ngày của kế hoạch.
  const workDate = loaded.data?.workDate;
  useEffect(() => { if (loaded.data) onChanged(loaded.data); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workDate]);
  // Tải lại lặng lẽ sau khi vào ca hoặc ra ca: lỗi ở đây không làm hỏng thao tác vừa xong.
  const refresh = async () => { try { setPlan(await getWorkDayPlan(planId)); } catch { /* giữ bản đang hiện */ } };
  const complete = async () => {
    const plan = loaded.data;
    if (!plan) return;
    const updated = await run(() => completeWorkDayPlan(plan), "Đã đánh dấu kế hoạch hoàn thành.");
    setCompleting(false);
    if (updated) setPlan(updated);
  };
  // Chốt người: thiếu người thì máy chủ trả CONFIRM_SHORT kèm số người thiếu; hỏi lại rồi gửi với `confirmShort`.
  const lock = async (confirmShort: boolean) => {
    const plan = loaded.data;
    if (!plan) return;
    const updated = await run(async () => {
      try {
        return await lockWorkDayPlan(plan, confirmShort);
      } catch (e) {
        const missing = shortfallOf(e);
        if (confirmShort || missing === null) throw e;
        setLockAsk(missing);
        return null;
      }
    });
    if (!updated) {
      // Lỗi khác (kế hoạch đã đổi, đã bắt đầu làm...): đóng hộp hỏi nếu không phải câu hỏi thiếu người.
      if (updated === undefined) setLockAsk(null);
      return;
    }
    setLockAsk(null);
    setPlan(updated);
    openSnackbar({ text: `Đã chốt người ${updated.code}. Cả đội được báo. Trong ngày làm, bấm “Bắt đầu ngày làm” để mở mã vào ca.`, type: "success", duration: 5000 });
  };
  const unlock = async () => {
    const plan = loaded.data;
    if (!plan) return;
    const updated = await run(() => unlockWorkDayPlan(plan));
    setUnlocking(false);
    if (!updated) return;
    setPlan(updated);
    openSnackbar({ text: `Đã bỏ chốt người ${updated.code}. Bạn mời hoặc xác nhận thêm người được.`, type: "success", duration: 5000 });
  };
  const cancel = async (reason: string) => {
    const plan = loaded.data;
    if (!plan) return false;
    const updated = await run(() => cancelWorkDayPlan(plan, reason), "Đã hủy kế hoạch.");
    if (updated) setPlan(updated);
    return !!updated;
  };

  return <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>{plan => editing && plan.allowed.canEdit ? <WorkDayPlanForm key={plan.rowVersion} day={plan.workDate} plan={plan}
    onSaved={saved => { setPlan(saved); onEditing(false); openSnackbar({ text: `Đã lưu kế hoạch ${saved.code}.`, type: "success" }); }} /> : <>
    <div className="card form">
      <h3 className="block__title">{plan.code} · {planKindText(plan)}</h3>
      <div><Badge {...planStatus(plan.status)} /></div>
      {staffingWarning(plan) && <p className="form__hint" role="status">{staffingWarning(plan)}. Chỉ là cảnh báo: vẫn chấm công và ghi nhận được. Mời thêm người, thêm người thuê ngoài hoặc giảm số người cần nếu muốn đủ người.</p>}
      {plan.allowed.canLock && <p className="form__hint">Hai bước: chọn xong người thì bấm “Chốt người” ở cuối trang (lời mời chưa trả lời sẽ không thành công); rồi trong ngày làm bấm “Bắt đầu ngày làm” ở mục Điểm danh để mở mã vào ca.</p>}
      {plan.status === "Locked" && <p className="form__hint">Đã chốt người: không mời hay xác nhận thêm người. Cần thêm người thì bấm “Bỏ chốt người”.</p>}
      {plan.status === "Cancelled" && <p className="form__hint">Kế hoạch đã hủy{plan.cancelReason ? `: ${plan.cancelReason}` : "."}</p>}
    </div>
    <Facts items={[
      ["Ngày làm", date(plan.workDate)],
      ["Giờ làm", planHours(plan)],
      ["Vùng", plan.zone.name],
      ["Bè", plan.raft?.code ?? null],
      ["Loại công việc", plan.kind === "Other" ? plan.jobType?.name ?? null : null],
      ["Công việc ươm", plan.kind === "Nursery" && plan.nurseryAction ? NURSERY_ACTION_TEXT[plan.nurseryAction] : null],
      [plan.nurseryAction === "Complete" ? "Đợt ươm cần hoàn tất" : "Đợt ươm đang chăm", plan.nurseryBatch?.code ?? null],
      ["Lô giống nguồn", plan.sourceSeedLot ? [plan.sourceSeedLot.code, plan.sourceSeedLot.name].filter(Boolean).join(" · ") : null],
      ["Đợt ươm nguồn", plan.sourceNurseryBatch?.code ?? null],
      ["Số lượng dự kiến", expectedText(plan)],
      ["Loại hàu", plan.product?.name ?? null],
      ["Ca làm việc", plan.workShift ? planShiftText(plan.workShift) : null],
      ["Kế hoạch thu hoạch", plan.harvestPlan ? `${plan.harvestPlan.harvestPlanCode}, dòng ${plan.harvestPlan.lineNumber}` : null],
      ["Thu cho yêu cầu", plan.purchaseRequest ? `${plan.purchaseRequest.code} · ${plan.purchaseRequest.customerName} · ${plan.purchaseRequest.cages} lồng ${plan.purchaseRequest.productName}` : null],
      ["Ngày giao hàng", plan.purchaseRequest ? date(plan.purchaseRequest.pickupDate) : null],
      ["Người phụ trách", plan.responsible.name],
      ["Người tạo", plan.createdBy],
      ["Số người", staffingText(plan)],
      ["Ghi chú", plan.note],
      ["Hoàn thành lúc", plan.completedAt ? dayTime(plan.completedAt) : null],
    ]} />
    <PlanMembers plan={plan} onPlan={setPlan} />
    <PlanOutsiders plan={plan} onPlan={setPlan} />
    <PlanAttendance plan={plan} onPlan={setPlan} onRefresh={refresh} />
    <PlanRecord plan={plan} />
    <div className="button-stack">
      {plan.allowed.canLock && <Button fullWidth size="large" disabled={busy} onClick={() => setLockAsk(plan.staffing.missing > 0 ? plan.staffing.missing : 0)}>Chốt người</Button>}
      {plan.allowed.canUnlock && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setUnlocking(true)}>Bỏ chốt người</Button>}
      {plan.allowed.canComplete && <Button fullWidth size="large" disabled={busy} onClick={() => setCompleting(true)}>Hoàn thành kế hoạch</Button>}
      {plan.allowed.canEdit && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => onEditing(true)}>Sửa thông tin kế hoạch</Button>}
      <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => void loaded.reload()}>Tải lại kế hoạch</Button>
      {plan.allowed.canCancel && <Button fullWidth size="large" variant="tertiary" type="danger" disabled={busy} onClick={() => setCancelling(true)}>Hủy kế hoạch</Button>}
    </div>
    <ConfirmSheet visible={lockAsk !== null} busy={busy} title={lockAsk ? "Vẫn chốt người?" : "Chốt người?"} confirmText={lockAsk ? "Vẫn chốt người" : "Chốt người"}
      message={<p>{lockAsk ? `Còn thiếu ${lockAsk} người, vẫn chốt? ` : ""}Chốt người ${plan.code}: lời mời chưa trả lời sẽ không thành công, không mời thêm người được và cả đội nhận thông báo. Muốn thêm người, bạn bấm “Bỏ chốt người”. Chốt xong, trong ngày làm bấm “Bắt đầu ngày làm” để mở mã vào ca.</p>}
      onClose={() => { if (!busy) setLockAsk(null); }} onConfirm={() => void lock(!!lockAsk)} />
    <ConfirmSheet visible={unlocking} busy={busy} title="Bỏ chốt người?" confirmText="Bỏ chốt người"
      message={<p>Kế hoạch {plan.code} bỏ chốt để mời hoặc xác nhận thêm người; cả đội nhận thông báo. Chưa bắt đầu ngày làm được tới khi bạn chốt người lần nữa.</p>}
      onClose={() => { if (!busy) setUnlocking(false); }} onConfirm={() => void unlock()} />
    <ConfirmSheet visible={completing} busy={busy} title="Hoàn thành kế hoạch?" confirmText="Đúng, đã làm xong"
      message={<p>Đánh dấu kế hoạch {plan.code} đã làm xong. Nên làm sau khi mọi người đã ra ca.</p>}
      onClose={() => { if (!busy) setCompleting(false); }} onConfirm={() => void complete()} />
    <ReasonSheet visible={cancelling} busy={busy} danger title="Hủy kế hoạch?" confirmText="Hủy kế hoạch"
      intro="Phân công của những người chưa vào ca sẽ bị gỡ. Người đã vào ca thì không hủy được."
      onClose={() => setCancelling(false)} onConfirm={cancel} />
  </>}</Loadable>;
}
