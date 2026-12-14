import type { HarvestPlanListItem, HarvestPlanOrder, HarvestPlanZone } from "@/features/farming/models/HarvestPlan";
import { useAtomValue } from "jotai";
import { useCallback } from "react";
import { useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Empty } from "@/components/Empty/Empty";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import PagedList from "@/components/PagedList/PagedList";
import { PermissionsPending } from "@/features/auth/components/PermissionsPending/PermissionsPending";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { assignedHarvestPlans, listHarvestPlans, PLAN_STATUS } from "@/features/farming/services/harvestPlanService";
import { executorText, planStatusLabel, progressText } from "@/features/farming/utils/harvestPlanText";
import { useLoad } from "@/hooks/useLoad";
import { usePaged } from "@/hooks/usePaged";
import { dateTime } from "@/utils/format";
import { hasPermissionAction } from "@/utils/permissionAction";

const ACTIVE = [PLAN_STATUS.assigned, PLAN_STATUS.received, PLAN_STATUS.harvesting];

type PlanRow = Pick<HarvestPlanListItem, "id" | "code" | "statusId" | "executor" | "plannedAt" | "progress"> & {
  zones: HarvestPlanZone[];
  orders: HarvestPlanOrder[];
  raftCodes: string[];
};

const ordersText = (orders: HarvestPlanOrder[]) =>
  orders.length ? `Đơn ${orders.map((o) => (o.customer ? `${o.code} (${o.customer.name})` : o.code)).join(", ")}` : null;

function PlanItem({ plan }: { plan: PlanRow }) {
  const navigate = useNavigate();
  const status = planStatusLabel(plan.statusId);
  return (
    <Row
      title={`${plan.code} · ${dateTime(plan.plannedAt)}`}
      meta={[
        `Bè ${plan.raftCodes.join(", ")} · vùng ${plan.zones.map((z) => z.code).join(", ")}`,
        ordersText(plan.orders),
        `${executorText(plan.executor)} · ${progressText(plan.progress)}`,
      ].filter(Boolean).join(" · ")}
      badge={<Badge text={status.text} tone={status.tone} />}
      onClick={() => navigate(`/manage/harvest-plans/${plan.id}`)}
    />
  );
}

function VisibleActivePlans() {
  // Danh sách và chi tiết dùng cùng quyền HARVEST_PLANS/View theo vùng.
  const list = usePaged(useCallback((page: number) => listHarvestPlans(ACTIVE, page), []));
  return <PagedList list={list} unit="kế hoạch" emptyIcon="zi-calendar" emptyTitle="Chưa có kế hoạch nào đang thực hiện">
    {plan => <PlanItem key={plan.id} plan={plan} />}
  </PagedList>;
}

/**
 * Kế hoạch thu hoạch (KHT) đang làm. Chủ HTX lập kế hoạch từ đơn đặt hàng, nên thấy thêm các kế hoạch nháp để mời người rồi chốt; người thu ghi
 * nhận thu từng bè, mỗi bè thu xong thành một lô chờ cân ở "Cân tại cảng". Kế hoạch tự hoàn thành khi mọi bè xong: máy chủ đã bỏ bước nhận, bàn giao
 * và hoàn thành bằng tay, nên không còn mục "Đã bàn giao, chờ hoàn thành".
 */
export default function HarvestPlansPage() {
  const permissions = useAtomValue(permissionsAtom);
  const owner = !!permissions?.isCooperativeOwner;
  const seesPlans = hasPermissionAction(permissions, "HARVEST_PLANS", "View");
  const seesHarvests = hasPermissionAction(permissions, "HARVESTS", "View");
  const active = useLoad(async (): Promise<PlanRow[]> => {
    if (!owner) return [];
    const { plans } = await assignedHarvestPlans();
    return plans.map(p => ({ ...p, raftCodes: p.lines.map(l => l.raftCode) }));
  }, [owner]);
  const drafts = useLoad(() => (owner ? listHarvestPlans([PLAN_STATUS.draft]) : Promise.resolve(null)), [owner]);

  if (!permissions || !seesPlans) return <ManagePage title="Kế hoạch thu hoạch">
    {permissions ? <Empty icon="zi-lock" title="Bạn chưa có quyền xem kế hoạch thu hoạch" /> : <PermissionsPending />}
  </ManagePage>;

  return (
    <ManagePage title="Kế hoạch thu hoạch">
      <p className="form__intro">
        {owner ? "Lập kế hoạch từ màn Đơn đặt hàng hoặc yêu cầu mua, mời đủ người rồi chốt." : "Chủ HTX lập kế hoạch từ đơn đặt hàng."}
        {seesHarvests && ` Mỗi bè thu xong thành một lô ${owner ? "chờ cân ở Cân tại cảng" : "chờ Chủ HTX cân ở cảng"}. Mọi bè xong thì kế hoạch tự hoàn thành.`}
      </p>
      {owner && (
        <Section title="Nháp, chưa chốt">
          <Loadable data={drafts.data} error={drafts.error} reload={() => void drafts.reload()}>
            {(page) =>
              !page || page.items.length === 0 ? (
                <p className="form__hint">Không có kế hoạch nháp nào. Mở đơn đặt hàng và bấm "Lập kế hoạch thu hoạch".</p>
              ) : (
                <Rows>{page.items.map(plan => <PlanItem key={plan.id} plan={plan} />)}</Rows>
              )
            }
          </Loadable>
        </Section>
      )}
      <Section title="Đang thực hiện">
        {owner ? <Loadable data={active.data} error={active.error} reload={() => void active.reload()}>
          {(plans) =>
            plans.length === 0 ? (
              <Empty icon="zi-calendar" title="Chưa có kế hoạch thu hoạch nào cần làm" text="Kế hoạch được giao cho vùng của bạn sẽ hiện ở đây." />
            ) : (
              <Rows>{plans.map(plan => <PlanItem key={plan.id} plan={plan} />)}</Rows>
            )
          }
        </Loadable> : <VisibleActivePlans />}
      </Section>
    </ManagePage>
  );
}
