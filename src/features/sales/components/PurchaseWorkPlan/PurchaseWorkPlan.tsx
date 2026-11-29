import type { PurchaseRequest } from "@/features/sales/models/PurchaseRequest";
import { Button, useNavigate } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import { Section } from "@/components/Section/Section";
import { isAwaitingAnswer, PURCHASE_STATUS } from "@/features/sales/services/salesService";
import { planStatus, workPlansPath } from "@/features/workforce/utils/workPlanText";
import { date } from "@/utils/format";

/** Đường dẫn mở form kế hoạch ngày làm với loại Thu hoạch và yêu cầu này chọn sẵn (vẫn đổi được). */
export const harvestPlanFormPath = (requestId: string) => `/manage/work-plans?create=Harvest&request=${encodeURIComponent(requestId)}`;

/**
 * Kế hoạch ngày làm thu hoạch của yêu cầu (quyết định 29/11/2026): Chủ HTX lập kế hoạch, mời người, đủ người mới nhận đơn được.
 * Chưa có kế hoạch thì có nút lập; có rồi thì hiện trạng thái và mở kế hoạch để mời người, chấm công.
 */
export default function PurchaseWorkPlan({ row }: { row: PurchaseRequest }) {
  const navigate = useNavigate();
  const plan = row.workPlan;
  const waitingTrader = row.statusId === PURCHASE_STATUS.awaitingTraderAgreement;
  return <Section title="Kế hoạch ngày làm thu hoạch"><div className="card form">
    {plan ? <>
      <p>{plan.code} · ngày {date(plan.workDate)} · cần {plan.requiredPeople} người</p>
      <Badge {...planStatus(plan.status)} />
      <p className="form__hint">{plan.staffed ? "Kế hoạch đã đủ người: có thể nhận đơn." : "Kế hoạch chưa đủ người: mời thêm người rồi mới nhận đơn được."}</p>
      <Button fullWidth size="large" variant="secondary" onClick={() => navigate(workPlansPath(plan.workDate, plan.id))}>Xem kế hoạch, mời người</Button>
    </> : waitingTrader ? <p className="form__hint">Đang chờ thương lái đồng ý đề xuất. Thương lái đồng ý rồi mới lập kế hoạch thu hoạch.</p>
      : isAwaitingAnswer(row.statusId) ? <>
        <p className="form__hint">Chưa có kế hoạch. Lập kế hoạch ngày làm thu hoạch cho yêu cầu này, mời đủ người rồi mới nhận đơn.</p>
        <Button fullWidth size="large" onClick={() => navigate(harvestPlanFormPath(row.id))}>Lập kế hoạch ngày làm</Button>
      </> : <p className="form__hint">Yêu cầu này không có kế hoạch ngày làm thu hoạch.</p>}
  </div></Section>;
}
