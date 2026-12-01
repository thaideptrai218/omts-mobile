import type { PurchaseRequest } from "@/features/sales/models/PurchaseRequest";
import { Button, useNavigate } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import { Section } from "@/components/Section/Section";
import { PURCHASE_STATUS } from "@/features/sales/services/salesService";
import { planStatus, workPlansPath } from "@/features/workforce/utils/workPlanText";
import { date } from "@/utils/format";

/**
 * Kế hoạch ngày làm thu hoạch riêng của yêu cầu, lập theo cách cũ của điện thoại (một bè, không qua KHT): hiện trạng thái và mở kế hoạch để mời người;
 * đủ người mới nhận đơn được. Yêu cầu mới lập kế hoạch thu hoạch (KHT) cho đơn như bản web, xem `OrderHarvestPlans`.
 */
export default function PurchaseWorkPlan({ row }: { row: PurchaseRequest }) {
  const navigate = useNavigate();
  const plan = row.workPlan;
  const waitingTrader = row.statusId === PURCHASE_STATUS.awaitingTraderAgreement;
  return <Section title="Kế hoạch ngày làm thu hoạch"><div className="card form">
    {plan ? <>
      <p>{plan.code} · ngày {date(plan.workDate)} · cần {plan.requiredPeople} người</p>
      <Badge {...planStatus(plan.status)} />
      <p className="form__hint">{!plan.staffed ? "Kế hoạch chưa đủ người: mời thêm người, hoặc gửi điều chỉnh số lồng cho thương lái."
        : waitingTrader ? "Kế hoạch đã đủ người. Nhận đơn được khi thương lái trả lời điều chỉnh." : "Kế hoạch đã đủ người: có thể nhận đơn. Phải nhận đơn thì đội mới cân được hàu của đơn này."}</p>
      <Button fullWidth size="large" variant="secondary" onClick={() => navigate(workPlansPath(plan.workDate, plan.id))}>Xem kế hoạch, mời người</Button>
    </> : null}
  </div></Section>;
}
