import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { Button } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Empty } from "@/components/Empty/Empty";
import { Loadable } from "@/components/Loadable/Loadable";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { workDayPlans } from "@/features/workforce/services/workDayPlanService";
import { isOpenPlan, peopleText, planPlace, planStatus, RECORD_LOCK_TEXT, RECORD_NOT_YET_TEXT, recordGate, shiftDay } from "@/features/workforce/utils/workPlanText";
import { useLoad } from "@/hooks/useLoad";
import { date, todayIso } from "@/utils/format";

/** Kế hoạch tìm trong khoảng này quanh hôm nay. */
const WINDOW_DAYS = 30;

/**
 * Chọn kế hoạch ngày làm để ghi nhận: một bản ghi (đợt ươm, phiên thả giống...) chỉ ghi được từ kế hoạch. Kế hoạch chưa đến ngày, chưa chốt người
 * hoặc chưa đủ người vẫn hiện kèm lý do; bấm vào để mở kế hoạch và xử lý ở đó. Chưa có kế hoạch nào thì mời tạo.
 */
export function PlanChooser({ match, emptyText, canCreate, onCreate, onPick, onOpenPlan }: {
  match: (plan: WorkDayPlan) => boolean;
  emptyText: string;
  canCreate: boolean;
  onCreate: () => void;
  onPick: (plan: WorkDayPlan) => void;
  /** Kế hoạch chưa ghi nhận được: mở màn Hôm nay để chốt người hoặc mời thêm. */
  onOpenPlan: (plan: WorkDayPlan) => void;
}) {
  const today = todayIso();
  const plans = useLoad(() => workDayPlans(shiftDay(today, -WINDOW_DAYS), shiftDay(today, WINDOW_DAYS)), [today]);
  return <Loadable data={plans.data} error={plans.error} reload={() => void plans.reload()}>{(all) => {
    const items = all.filter((p) => isOpenPlan(p) && match(p)).sort((a, b) => b.workDate.localeCompare(a.workDate));
    return <>
      {items.length ? <Rows>{items.map((p) => {
        const gate = recordGate(p, today);
        const why = gate === "notYet" ? RECORD_NOT_YET_TEXT : gate === "needsLock" ? RECORD_LOCK_TEXT : p.status === "Staffing" ? "Chưa đủ người" : "";
        return <Row key={p.id} title={`${p.code} · ${date(p.workDate)}`} meta={`${planPlace(p)} · ${peopleText(p)}${why ? ` · ${why}` : ""}`}
          badge={<Badge {...planStatus(p.status)} />} onClick={() => (why ? onOpenPlan(p) : onPick(p))} />;
      })}</Rows> : <Empty icon="zi-calendar" title="Cần kế hoạch ngày làm" text={emptyText} />}
      {canCreate && <div className="button-stack"><Button fullWidth size="large" variant={items.length ? "secondary" : "primary"} onClick={onCreate}>Tạo kế hoạch ngày làm</Button></div>}
    </>;
  }}</Loadable>;
}
