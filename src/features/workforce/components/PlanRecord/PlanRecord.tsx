import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { Button, useNavigate } from "zmp-ui";
import { Facts } from "@/components/Facts/Facts";
import { Section } from "@/components/Section/Section";
import { canLockPlan, RECORD_LOCK_TEXT, RECORD_NOT_YET_TEXT, recordGate, recordGateHint } from "@/features/workforce/utils/workPlanText";
import { todayIso } from "@/utils/format";
import "@/features/workforce/styles/workforce.scss";

/**
 * Ghi nhận của kế hoạch. Thả giống mở màn Thả giống của bè ở chế độ "từ kế hoạch": màn tự tìm chu kỳ đang nuôi, bè chưa có chu kỳ
 * mà kế hoạch có đợt ươm nguồn thì lần lưu đầu tiên mở chu kỳ (`POST api/rafts/{raftId}/seeding-records`). Đội làm việc lấy từ kế hoạch
 * và bản ghi gắn với kế hoạch. Ươm giống và Thu hoạch chưa có màn ghi trên điện thoại nên ghi trên web. Sau khi có bản ghi, mã bản ghi hiện ở đây.
 */
export function PlanRecord({ plan }: { plan: WorkDayPlan }) {
  const navigate = useNavigate();
  // Máy chủ có chốt người: chưa đến ngày làm hoặc chưa chốt người thì chưa ghi được. Đã chốt thì ghi được như đã đủ người.
  const gate = recordGate(plan, todayIso());
  const running = plan.status === "Ready" || plan.status === "Locked" || plan.status === "InProgress";
  const { record } = plan;

  const recordSeeding = () => {
    if (plan.raft) navigate(`/manage/rafts/${plan.raft.id}/seeding?plan=${plan.id}`);
  };

  return <Section title="Ghi nhận">
    {record ? <>
      <Facts items={[
        ["Đã ghi nhận", record.kind === "NurseryBatch" ? "Đợt ươm" : "Phiên thả giống"],
        [record.kind === "NurseryBatch" ? "Mã đợt ươm" : "Mã phiên", record.code],
      ]} />
      {record.kind === "SeedingRecord" && record.cycleId && <div className="button-stack">
        <Button fullWidth size="large" variant="secondary" onClick={() => navigate(`/manage/cycles/${record.cycleId}/seeding`)}>Xem màn Thả giống</Button>
      </div>}
    </>
      : plan.kind === "Seeding" ? (gate !== "open"
        ? <div className="button-stack">
          <p className="form__hint">{recordGateHint(plan, gate, "ghi nhận thả giống")}{gate === "needsLock" && canLockPlan(plan) ? " Bấm “Chốt người” ở cuối trang." : ""}</p>
          <Button fullWidth size="large" disabled>{gate === "notYet" ? RECORD_NOT_YET_TEXT : RECORD_LOCK_TEXT}</Button>
        </div>
        : running
        ? <div className="button-stack">
          <p className="form__hint">Đội làm việc lấy từ kế hoạch này. Bạn chọn các luống, nhập lượng giống và chụp ảnh tại bè.</p>
          <Button fullWidth size="large" onClick={recordSeeding}>Ghi nhận thả giống</Button>
        </div>
        : <p className="form__hint">{plan.status === "Staffing" ? "Ghi nhận được khi kế hoạch đủ người." : "Kế hoạch này không còn ghi nhận được."}</p>)
      // Chăm sóc đợt ươm và Việc khác không có bản ghi: xong việc thì bấm Hoàn thành kế hoạch.
      : plan.allowManualComplete || plan.kind === "Other" || (plan.kind === "Nursery" && plan.nurseryAction === "Care")
        ? <p className="form__hint">Việc này không có ghi nhận. Làm xong thì bấm “Hoàn thành kế hoạch” ở cuối trang.</p>
        : <div className="card form">
          <p className="block__title">Ghi nhận trên web</p>
          <p className="form__hint">{plan.kind === "Nursery"
            ? plan.nurseryAction === "Complete"
              ? `Số mảnh còn sống của đợt ươm ${plan.nurseryBatch?.code ?? ""} được ghi trên web; ghi xong thì kế hoạch hoàn thành.`
              : "Mẻ ươm giống được tạo trên web từ kế hoạch này; mã đợt ươm sẽ hiện ở đây sau khi tạo."
            : `Lô thu hoạch được ghi trên web theo dòng kế hoạch thu hoạch ${plan.harvestPlan?.harvestPlanCode ?? ""}.`}</p>
        </div>}
  </Section>;
}
