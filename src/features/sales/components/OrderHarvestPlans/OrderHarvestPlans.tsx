import type { HarvestPlanListItem } from "@/features/farming/models/HarvestPlan";
import type { Paged } from "@/models/Pagination";
import { Button, useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Loadable } from "@/components/Loadable/Loadable";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { PLAN_STATUS } from "@/features/farming/services/harvestPlanService";
import { listStaffingText, planStatusLabel, progressText } from "@/features/farming/utils/harvestPlanText";
import { dateTime } from "@/utils/format";

/**
 * Kế hoạch thu hoạch (KHT) của một đơn, như bản web: bè, người thu đủ chưa, tiến độ; bấm để mở kế hoạch (mời người, chốt, ghi nhận thu). Dùng ở trang yêu cầu mua và trang
 * đơn đặt hàng; trang tải danh sách rồi truyền vào, vì nút nhận đơn cũng cần nó. Chưa có kế hoạch, hoặc các kế hoạch đều đã hủy, thì Chủ HTX bấm "Lập kế hoạch thu hoạch"
 * (`canCreate`); lưu kế hoạch là có kế hoạch ngày làm cho từng bè.
 */
export default function OrderHarvestPlans({ salesOrderId, salesOrderCode, plans, error, reload, canCreate, nextStep }: {
  salesOrderId: string; salesOrderCode: string | null; plans: Paged<HarvestPlanListItem> | null; error: string; reload: () => void; canCreate: boolean; nextStep: string;
}) {
  const navigate = useNavigate();
  return (
    <Section title="Kế hoạch thu hoạch">
      <Loadable data={plans} error={error} reload={reload}>
        {(page) => {
          const planned = page.items.some((p) => p.statusId !== PLAN_STATUS.cancelled);
          return (
            <div className="form">
              {page.items.length > 0 && (
                <Rows>
                  {page.items.map((p) => {
                    const status = planStatusLabel(p.statusId);
                    return (
                      <Row
                        key={p.id}
                        title={`${p.code} · ${dateTime(p.plannedAt)}`}
                        meta={[`Bè ${p.raftCodes.join(", ")}`, listStaffingText(p), progressText(p.progress)].filter(Boolean).join(" · ")}
                        badge={<Badge text={status.text} tone={status.tone} />}
                        onClick={() => navigate(`/manage/harvest-plans/${p.id}`)}
                      />
                    );
                  })}
                </Rows>
              )}
              {!planned && (canCreate ? (
                <div className="card form">
                  <p className="form__hint">Chưa có kế hoạch thu hoạch cho đơn {salesOrderCode ?? ""}. Gắn đơn vào chuyến thu hoạch có sẵn hoặc lập kế hoạch mới; {nextStep}</p>
                  <Button fullWidth size="large" onClick={() => navigate(`/manage/harvest-plans/new?order=${encodeURIComponent(salesOrderId)}`)}>
                    Lập kế hoạch thu hoạch
                  </Button>
                </div>
              ) : page.items.length === 0 && <p className="form__hint">Chưa có kế hoạch thu hoạch cho đơn {salesOrderCode ?? ""}.</p>)}
            </div>
          );
        }}
      </Loadable>
    </Section>
  );
}
