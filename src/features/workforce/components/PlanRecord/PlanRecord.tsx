import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { Button, useLocation, useNavigate } from "zmp-ui";
import { Facts } from "@/components/Facts/Facts";
import { Section } from "@/components/Section/Section";
import { canLockPlan, RECORD_LOCK_TEXT, RECORD_NOT_YET_TEXT, recordGate, recordGateHint } from "@/features/workforce/utils/workPlanText";
import { todayIso } from "@/utils/format";
import "@/features/workforce/styles/workforce.scss";

/**
 * Ghi nhận của kế hoạch. Thả giống mở màn Thả giống của bè ở chế độ "từ kế hoạch": màn tự tìm chu kỳ đang nuôi, bè chưa có chu kỳ
 * mà kế hoạch có đợt ươm nguồn thì lần lưu đầu tiên mở chu kỳ (`POST api/rafts/{raftId}/seeding-records`). Đội làm việc lấy từ kế hoạch
 * và bản ghi gắn với kế hoạch. Ươm giống mở phiếu bắt đầu ươm (Bắt đầu mẻ ươm mới) hoặc phiếu số sống sót của đợt ươm (Hoàn tất ươm). Thu hoạch mở dòng bè của kế
 * hoạch thu hoạch. Sau khi có bản ghi, mã bản ghi hiện ở đây.
 */
export function PlanRecord({ plan }: { plan: WorkDayPlan }) {
  const navigate = useNavigate();
  const seedLotId = new URLSearchParams(useLocation().search).get("seedLot");
  // Máy chủ có chốt người: chưa đến ngày làm hoặc chưa chốt người thì chưa ghi được. Đã chốt thì ghi được như đã đủ người.
  const gate = recordGate(plan, todayIso());
  const running = plan.status === "Ready" || plan.status === "Locked" || plan.status === "InProgress";
  const { record } = plan;

  const work = recordWork(plan, seedLotId);

  return <Section title="Ghi nhận">
    {record ? <>
      <Facts items={[
        ["Đã ghi nhận", record.kind === "NurseryBatch" ? "Đợt ươm" : "Phiên thả giống"],
        [record.kind === "NurseryBatch" ? "Mã đợt ươm" : "Mã phiên", record.code],
      ]} />
      {record.kind === "NurseryBatch" && <div className="button-stack">
        <Button fullWidth size="large" variant="secondary" onClick={() => navigate(`/manage/nursery/${record.id}`)}>Xem đợt ươm</Button>
      </div>}
      {record.kind === "SeedingRecord" && record.cycleId && <div className="button-stack">
        <Button fullWidth size="large" variant="secondary" onClick={() => navigate(`/manage/cycles/${record.cycleId}/seeding`)}>Xem màn Thả giống</Button>
      </div>}
    </>
      : work ? (gate !== "open"
        ? <div className="button-stack">
          <p className="form__hint">{recordGateHint(plan, gate, work.action)}{gate === "needsLock" && canLockPlan(plan) ? " Bấm “Chốt người” ở cuối trang." : ""}</p>
          <Button fullWidth size="large" disabled>{gate === "notYet" ? RECORD_NOT_YET_TEXT : RECORD_LOCK_TEXT}</Button>
        </div>
        : running
        ? <div className="button-stack">
          <p className="form__hint">Đội làm việc lấy từ kế hoạch này. {work.hint}</p>
          <Button fullWidth size="large" onClick={() => navigate(work.path)}>{work.button}</Button>
        </div>
        : <p className="form__hint">{plan.status === "Staffing" ? "Ghi nhận được khi kế hoạch đủ người." : "Kế hoạch này không còn ghi nhận được."}</p>)
      // Chăm sóc đợt ươm và Việc khác không có bản ghi: xong việc thì bấm Hoàn thành kế hoạch.
      : plan.allowManualComplete || plan.kind === "Other" || (plan.kind === "Nursery" && plan.nurseryAction === "Care")
        ? <p className="form__hint">Việc này không có ghi nhận. Làm xong thì bấm “Hoàn thành kế hoạch” ở cuối trang.</p>
        : <p className="form__hint">{noRecordText(plan)}</p>}
  </Section>;
}

/** Màn ghi nhận của kế hoạch: nút, chữ giải thích và đường dẫn; null khi loại việc này không có bản ghi hoặc kế hoạch còn thiếu thông tin. */
function recordWork(plan: WorkDayPlan, seedLotId: string | null): { action: string; hint: string; button: string; path: string } | null {
  if (plan.kind === "Seeding" && plan.raft) return {
    action: "ghi nhận thả giống", button: "Ghi nhận thả giống", hint: "Bạn chọn các luống, nhập lượng giống và chụp ảnh tại bè.",
    path: `/manage/rafts/${plan.raft.id}/seeding?plan=${plan.id}`,
  };
  if (plan.kind === "Nursery" && plan.nurseryAction === "Complete" && plan.nurseryBatch) return {
    action: "ghi nhận hoàn tất ươm", button: "Ghi nhận hoàn tất ươm", hint: `Bạn nhập số mảnh còn sống của đợt ${plan.nurseryBatch.code} và chụp ảnh.`,
    path: `/manage/nursery/${plan.nurseryBatch.id}/complete?plan=${plan.id}`,
  };
  if (plan.kind === "Nursery" && (plan.nurseryAction === "Start" || (!plan.nurseryAction && !plan.nurseryBatch))) return {
    action: "ghi nhận ươm giống", button: "Ghi nhận bắt đầu ươm", hint: "Bạn nhập số mảnh vào ươm và chụp ảnh.",
    path: `/manage/nursery/new?plan=${plan.id}${seedLotId ? `&seedLot=${encodeURIComponent(seedLotId)}` : ""}`,
  };
  if (plan.kind === "Harvest" && plan.harvestPlan) return {
    action: "ghi nhận thu hoạch", button: "Ghi nhận thu hoạch", hint: `Lô ghi theo dòng ${plan.harvestPlan.lineNumber} của kế hoạch thu hoạch ${plan.harvestPlan.harvestPlanCode}.`,
    path: `/manage/harvest-plans/${plan.harvestPlan.harvestPlanId}/lines/${plan.harvestPlan.lineId}`,
  };
  return null;
}

/** Kế hoạch có bản ghi nhưng chưa đủ thông tin để mở màn ghi. */
function noRecordText(plan: WorkDayPlan): string {
  if (plan.kind === "Harvest") return "Kế hoạch này thu cho một yêu cầu mua. Nhận đơn xong, kế hoạch thu hoạch được lập và ghi nhận ở đây.";
  return "Kế hoạch chưa có đợt ươm để hoàn tất.";
}
