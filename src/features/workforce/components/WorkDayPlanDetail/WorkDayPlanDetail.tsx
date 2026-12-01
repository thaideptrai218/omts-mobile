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
import { PlanRecord } from "@/features/workforce/components/PlanRecord/PlanRecord";
import { cancelWorkDayPlan, completeWorkDayPlan, getWorkDayPlan, lockWorkDayPlan, unlockWorkDayPlan } from "@/features/workforce/services/workDayPlanService";
import { dayTime, isOpenPlan, KIND_TEXT, planHours, planStatus, shortfallOf, staffingNotice, supportsLocking } from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { date } from "@/utils/format";
import "@/features/workforce/styles/workforce.scss";

/** "3/5 người, đủ người" hoặc "3/5 người, còn thiếu 2". */
function staffingText(plan: WorkDayPlan) {
  const s = plan.staffing;
  return `${s.present}/${s.required} người, ${s.full ? "đủ người" : `còn thiếu ${s.missing}`}`;
}

/**
 * Chi tiết kế hoạch ngày làm: thông tin chung, người tham gia, người thuê ngoài, điểm danh và ghi nhận. Mọi thao tác máy chủ
 * trả về cả kế hoạch; màn thay bản cũ và báo `onChanged` để danh sách tải lại khi quay về.
 */
export default function WorkDayPlanDetail({ planId, onChanged }: { planId: string; onChanged: (plan: WorkDayPlan) => void }) {
  const loaded = useLoad(() => getWorkDayPlan(planId), [planId]);
  const { busy, run } = useAction();
  const [completing, setCompleting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const { openSnackbar } = useSnackbar();
  // Số người còn thiếu khi hỏi chốt lịch (0 khi đủ người); null là hộp hỏi đang đóng.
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
  // Chốt lịch: thiếu người thì máy chủ trả CONFIRM_SHORT kèm số người thiếu; hỏi lại rồi gửi với `confirmShort`.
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
    openSnackbar({ text: `Đã chốt lịch ${updated.code}. Cả đội được báo; mã QR điểm danh đã mở.`, type: "success", duration: 5000 });
  };
  const unlock = async () => {
    const plan = loaded.data;
    if (!plan) return;
    const updated = await run(() => unlockWorkDayPlan(plan));
    setUnlocking(false);
    if (!updated) return;
    setPlan(updated);
    openSnackbar({ text: `Đã mở lại lịch ${updated.code}. Bạn mời hoặc xác nhận thêm người được.`, type: "success", duration: 5000 });
  };
  const cancel = async (reason: string) => {
    const plan = loaded.data;
    if (!plan) return false;
    const updated = await run(() => cancelWorkDayPlan(plan, reason), "Đã hủy kế hoạch.");
    if (updated) setPlan(updated);
    return !!updated;
  };

  return <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>{plan => <>
    <div className="card form">
      <h3 className="block__title">{plan.code} · {KIND_TEXT[plan.kind]}</h3>
      <div><Badge {...planStatus(plan.status)} /></div>
      {plan.staffing.warning && isOpenPlan(plan) && <p className="form__hint" role="status">{staffingNotice(plan.staffing.warning)}</p>}
      {!supportsLocking(plan) && plan.status === "Staffing" && <p className="form__hint">Chưa đủ người nên chưa vào ca và chưa ghi nhận được. Mời thêm người, thêm người thuê ngoài hoặc giảm số người cần.</p>}
      {plan.allowed.canLock && <p className="form__hint">Chọn xong người thì bấm “Chốt lịch” ở cuối trang. Sau khi chốt, lời mời chưa trả lời sẽ không thành công, mã QR điểm danh mới mở.</p>}
      {plan.status === "Locked" && <p className="form__hint">Lịch đã chốt: không mời hay xác nhận thêm người. Cần thêm người thì bấm “Mở lại lịch”.</p>}
      {plan.status === "Cancelled" && <p className="form__hint">Kế hoạch đã hủy{plan.cancelReason ? `: ${plan.cancelReason}` : "."}</p>}
    </div>
    <Facts items={[
      ["Ngày làm", date(plan.workDate)],
      ["Giờ làm", planHours(plan)],
      ["Vùng", plan.zone.name],
      ["Bè", plan.raft?.code ?? null],
      ["Lô ươm đang chăm", plan.nurseryBatch?.code ?? null],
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
      {plan.allowed.canLock && <Button fullWidth size="large" disabled={busy} onClick={() => setLockAsk(plan.staffing.missing > 0 ? plan.staffing.missing : 0)}>Chốt lịch</Button>}
      {plan.allowed.canUnlock && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setUnlocking(true)}>Mở lại lịch</Button>}
      {plan.allowed.canComplete && <Button fullWidth size="large" disabled={busy} onClick={() => setCompleting(true)}>Hoàn thành kế hoạch</Button>}
      <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => void loaded.reload()}>Cập nhật kế hoạch</Button>
      {plan.allowed.canCancel && <Button fullWidth size="large" variant="tertiary" type="danger" disabled={busy} onClick={() => setCancelling(true)}>Hủy kế hoạch</Button>}
    </div>
    <ConfirmSheet visible={lockAsk !== null} busy={busy} title={lockAsk ? "Vẫn chốt lịch?" : "Chốt lịch?"} confirmText={lockAsk ? "Vẫn chốt lịch" : "Chốt lịch"}
      message={<p>{lockAsk ? `Còn thiếu ${lockAsk} người, vẫn chốt? ` : ""}Chốt lịch ${plan.code}: lời mời chưa trả lời sẽ không thành công, không mời thêm người được và cả đội nhận thông báo “Lịch đã chốt”. Muốn thêm người, bạn mở lại lịch.</p>}
      onClose={() => { if (!busy) setLockAsk(null); }} onConfirm={() => void lock(!!lockAsk)} />
    <ConfirmSheet visible={unlocking} busy={busy} title="Mở lại lịch?" confirmText="Mở lại lịch"
      message={<p>Lịch {plan.code} mở lại để mời hoặc xác nhận thêm người; cả đội nhận thông báo. Mã QR điểm danh khóa lại tới khi bạn chốt lịch lần nữa.</p>}
      onClose={() => { if (!busy) setUnlocking(false); }} onConfirm={() => void unlock()} />
    <ConfirmSheet visible={completing} busy={busy} title="Hoàn thành kế hoạch?" confirmText="Đúng, đã làm xong"
      message={<p>Đánh dấu kế hoạch {plan.code} đã làm xong. Nên làm sau khi mọi người đã ra ca.</p>}
      onClose={() => { if (!busy) setCompleting(false); }} onConfirm={() => void complete()} />
    <ReasonSheet visible={cancelling} busy={busy} danger title="Hủy kế hoạch?" confirmText="Hủy kế hoạch"
      intro="Phân công của những người chưa vào ca sẽ bị gỡ. Người đã vào ca thì không hủy được."
      onClose={() => setCancelling(false)} onConfirm={cancel} />
  </>}</Loadable>;
}
