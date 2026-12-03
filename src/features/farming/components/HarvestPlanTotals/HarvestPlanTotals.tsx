import type { HarvestPlan } from "@/features/farming/models/HarvestPlan";

import { Badge } from "@/components/Badge/Badge";
import { Loadable } from "@/components/Loadable/Loadable";
import { Section } from "@/components/Section/Section";
import { planOrderNeeds } from "@/features/farming/services/harvestPlanService";
import { gapLabel, mergeNeeds, planProvided } from "@/features/farming/utils/harvestNeeds";
import { useLoad } from "@/hooks/useLoad";
import { num } from "@/utils/format";

/**
 * Cần thu, dự kiến và đã thu của kế hoạch, theo sản phẩm (chốt 03/12/2026): cần thu là tổng số lồng của các đơn đang gắn; dự kiến là lồng đã thu cộng số dự kiến của bè chưa thu.
 * Chỉ Chủ HTX xem: người khác chỉ thấy các bè của vùng mình nên tổng không đúng.
 */
export function HarvestPlanTotals({ plan }: { plan: HarvestPlan }) {
  const needs = useLoad(() => planOrderNeeds(plan), [plan.id, plan.rowVersion]);
  return (
    <Section title="Số lồng theo đơn">
      <Loadable data={needs.data} error={needs.error} reload={() => void needs.reload()}>
        {({ drafts, closed }) => (
          <div className="card form">
            {mergeNeeds(drafts).map((need) => {
              const provided = planProvided(plan, need.productId);
              const gap = need.cages !== null && !provided.unknown && closed.length === 0 ? gapLabel(need.cages - provided.total) : null;
              return (
                <div key={need.productId}>
                  <p className="block__title">{need.productName}</p>
                  <p>
                    Cần thu {need.cages !== null ? num(need.cages, "lồng") : need.quantity} · Dự kiến {num(provided.total, "lồng")} · Đã thu {num(provided.harvested, "lồng")}
                  </p>
                  {provided.unknown && <p className="form__hint">Có bè chưa ghi số lồng dự kiến nên dự kiến chưa đủ.</p>}
                  {gap && <Badge text={gap.text} tone={gap.tone} />}
                </div>
              );
            })}
            {closed.length > 0 && <p className="form__hint">Đơn {closed.join(", ")} đã hoàn thành nên không tính vào số cần thu.</p>}
          </div>
        )}
      </Loadable>
    </Section>
  );
}
