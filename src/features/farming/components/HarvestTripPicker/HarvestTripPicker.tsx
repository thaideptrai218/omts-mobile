import type { HarvestPlanListItem } from "@/features/farming/models/HarvestPlan";
import type { Paged } from "@/models/Pagination";

import { Badge } from "@/components/Badge/Badge";
import { Loadable } from "@/components/Loadable/Loadable";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { executorText, listStaffingText, progressText } from "@/features/farming/utils/harvestPlanText";
import { tripChoices } from "@/features/farming/utils/harvestTrip";
import { dateTime, num } from "@/utils/format";

/**
 * Chuyến thu hoạch có sẵn (kế hoạch còn mở của đơn khác) khi lập kế hoạch: bấm một chuyến để gắn đơn vào chuyến đó.
 * Không có chuyến nào thì không hiện gì; tải lỗi thì chỉ khối này báo lỗi, form lập kế hoạch mới vẫn dùng được.
 */
export function HarvestTripPicker({ orderIds, pickupAt, trips, onPick }: {
  orderIds: string[];
  pickupAt: string | null;
  trips: { data: Paged<HarvestPlanListItem> | null; error: string; reload: () => Promise<void> };
  onPick: (plan: HarvestPlanListItem) => void;
}) {
  const choices = trips.data ? tripChoices(trips.data.items, orderIds, pickupAt) : null;
  if (choices?.length === 0) return null;
  return (
    <Section title="Chuyến thu hoạch có sẵn">
      <Loadable data={choices} error={trips.error} reload={() => void trips.reload()}>
        {(items) => (
          <>
            <p className="form__hint">Bấm một chuyến để gắn đơn vào chuyến đó, hoặc lập kế hoạch mới ở bên dưới.</p>
            <Rows>
              {items.map((p) => {
                const crew = listStaffingText(p);
                return (
                  <Row
                    key={p.id}
                    title={`${p.code} · ${dateTime(p.plannedAt)}`}
                    meta={[
                      `Bè ${p.raftCodes.join(", ")}`,
                      p.expectedCageCount !== null ? `dự kiến ${num(p.expectedCageCount, "lồng")}` : null,
                      p.orders.length ? `đơn ${p.orders.map((o) => (o.customer ? `${o.code} (${o.customer.name})` : o.code)).join(", ")}` : null,
                      executorText(p.executor),
                      progressText(p.progress),
                    ].filter(Boolean).join(" · ")}
                    badge={crew ? <Badge text={crew.charAt(0).toUpperCase() + crew.slice(1)} tone={p.staffing?.ready ? "success" : "warning"} /> : undefined}
                    onClick={() => onPick(p)}
                  />
                );
              })}
            </Rows>
            {trips.data && trips.data.total > trips.data.items.length && (
              <p className="form__hint">Đang hiện {num(trips.data.items.length)} chuyến mới nhất trong {num(trips.data.total)} chuyến còn mở.</p>
            )}
          </>
        )}
      </Loadable>
    </Section>
  );
}
