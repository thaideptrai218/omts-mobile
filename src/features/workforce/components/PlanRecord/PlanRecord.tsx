import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { Button, useNavigate, useSnackbar } from "zmp-ui";
import { Facts } from "@/components/Facts/Facts";
import { Section } from "@/components/Section/Section";
import { CYCLE_STATUS, raftCycles } from "@/features/farming/services/cultivationService";
import { canLockPlan, RECORD_LOCK_TEXT, RECORD_NOT_YET_TEXT, recordGate, recordGateHint } from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";
import { todayIso } from "@/utils/format";
import "@/features/workforce/styles/workforce.scss";

/**
 * Ghi nhận của kế hoạch. Thả giống mở màn Thả giống của chu kỳ đang nuôi trên bè, ở chế độ "từ kế hoạch": đội làm việc lấy từ
 * kế hoạch và bản ghi gắn với kế hoạch. Ươm giống và Thu hoạch chưa có màn trên điện thoại nên ghi trên web. Sau khi có bản ghi,
 * mã bản ghi hiện ở đây.
 */
export function PlanRecord({ plan }: { plan: WorkDayPlan }) {
  const navigate = useNavigate();
  const { openSnackbar } = useSnackbar();
  const { busy, run } = useAction();
  // Máy chủ có chốt lịch: chưa đến ngày làm hoặc chưa chốt lịch thì chưa ghi được. Đã chốt thì ghi được như đã đủ người.
  const gate = recordGate(plan, todayIso());
  const running = plan.status === "Ready" || plan.status === "Locked" || plan.status === "InProgress";
  const { record } = plan;

  const recordSeeding = async () => {
    if (!plan.raft) return;
    const raftId = plan.raft.id;
    const cycles = await run(() => raftCycles(raftId));
    if (!cycles) return;
    const open = cycles.find(c => c.statusId === CYCLE_STATUS.open);
    if (!open) { openSnackbar({ text: "Bè chưa có chu kỳ nuôi đang mở. Hãy mở chu kỳ nuôi cho bè rồi ghi nhận thả giống.", type: "warning", duration: 6000 }); return; }
    navigate(`/manage/cycles/${open.id}/seeding?plan=${plan.id}`);
  };

  return <Section title="Ghi nhận">
    {record ? <>
      <Facts items={[
        ["Đã ghi nhận", record.kind === "NurseryBatch" ? "Lô ươm" : "Phiên thả giống"],
        ["Mã lô ươm", record.code],
      ]} />
      {record.kind === "SeedingRecord" && record.cycleId && <div className="button-stack">
        <Button fullWidth size="large" variant="secondary" onClick={() => navigate(`/manage/cycles/${record.cycleId}/seeding`)}>Xem màn Thả giống</Button>
      </div>}
    </>
      : plan.kind === "Seeding" ? (gate !== "open"
        ? <div className="button-stack">
          <p className="form__hint">{recordGateHint(plan, gate, "ghi nhận thả giống")}{gate === "needsLock" && canLockPlan(plan) ? " Bấm “Chốt lịch” ở cuối trang." : ""}</p>
          <Button fullWidth size="large" disabled>{gate === "notYet" ? RECORD_NOT_YET_TEXT : RECORD_LOCK_TEXT}</Button>
        </div>
        : running
        ? <div className="button-stack">
          <p className="form__hint">Đội làm việc lấy từ kế hoạch này. Bạn chỉ nhập ngày, lô giống, các luống, lượng giống và ảnh.</p>
          <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void recordSeeding()}>Ghi nhận thả giống</Button>
        </div>
        : <p className="form__hint">{plan.status === "Staffing" ? "Ghi nhận được khi kế hoạch đủ người." : "Kế hoạch này không còn ghi nhận được."}</p>)
        : <div className="card form">
          <p className="block__title">Ghi nhận trên web</p>
          <p className="form__hint">{plan.kind === "Nursery"
            ? "Lô ươm giống được tạo trên web từ kế hoạch này; mã lô sẽ hiện ở đây sau khi tạo."
            : `Lô thu hoạch được ghi trên web theo dòng kế hoạch thu hoạch ${plan.harvestPlan?.harvestPlanCode ?? ""}.`}</p>
        </div>}
  </Section>;
}
