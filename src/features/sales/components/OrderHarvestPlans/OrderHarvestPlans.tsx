import type { HarvestPlanListItem } from "@/features/farming/models/HarvestPlan";
import type { Paged } from "@/models/Pagination";
import { Button, useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Loadable } from "@/components/Loadable/Loadable";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { listStaffingText, planStatusLabel, progressText } from "@/features/farming/utils/harvestPlanText";
import { dateTime } from "@/utils/format";

/**
 * Kế hoạch thu hoạch (KHT) của đơn mà yêu cầu mua tạo ra, như bản web: bè, người thu đủ chưa, tiến độ; bấm để mở kế hoạch (mời người, chốt, ghi nhận thu).
 * Chưa có kế hoạch thì Chủ HTX bấm "Lập kế hoạch thu hoạch" (`canCreate`). Trang yêu cầu mua tải danh sách và truyền vào, vì nút nhận đơn cũng cần nó.
 */
export default function OrderHarvestPlans({ salesOrderId, salesOrderCode, plans, error, reload, canCreate }: {
  salesOrderId: string; salesOrderCode: string | null; plans: Paged<HarvestPlanListItem> | null; error: string; reload: () => void; canCreate: boolean;
}) {
  const navigate = useNavigate();
  return (
    <Section title="Kế hoạch thu hoạch">
      <Loadable data={plans} error={error} reload={reload}>
        {(page) =>
          page.items.length === 0 ? (
            canCreate ? (
              <div className="card form">
                <p className="form__hint">Chưa có kế hoạch thu hoạch cho đơn {salesOrderCode ?? ""}. Gắn đơn vào chuyến thu hoạch có sẵn hoặc lập kế hoạch mới; mời đủ người rồi mới nhận đơn.</p>
                <Button fullWidth size="large" onClick={() => navigate(`/manage/harvest-plans/new?order=${encodeURIComponent(salesOrderId)}`)}>
                  Lập kế hoạch thu hoạch
                </Button>
              </div>
            ) : (
              <p className="form__hint">Chưa có kế hoạch thu hoạch cho đơn {salesOrderCode ?? ""}.</p>
            )
          ) : (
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
          )
        }
      </Loadable>
    </Section>
  );
}
