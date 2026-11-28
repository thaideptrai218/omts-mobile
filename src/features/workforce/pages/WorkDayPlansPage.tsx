import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { useState } from "react";
import { Button, useLocation } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import DateField from "@/components/DateField/DateField";
import { Empty } from "@/components/Empty/Empty";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import WorkforceGate from "@/features/workforce/components/WorkforceGate/WorkforceGate";
import WorkDayPlanDetail from "@/features/workforce/components/WorkDayPlanDetail/WorkDayPlanDetail";
import WorkDayPlanForm from "@/features/workforce/components/WorkDayPlanForm/WorkDayPlanForm";
import { workDayPlans } from "@/features/workforce/services/workDayPlanService";
import { KIND_TEXT, peopleText, planHours, planPlace, planStatus } from "@/features/workforce/utils/workPlanText";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { todayIso } from "@/utils/format";

export default function WorkDayPlansPage() { return <WorkforceGate mode="manager"><Today /></WorkforceGate>; }

/** Kế hoạch đang làm trước, đã hủy cuối; trong mỗi nhóm theo giờ bắt đầu rồi mã. */
const byOrder = (a: WorkDayPlan, b: WorkDayPlan) =>
  Number(a.status === "Cancelled") - Number(b.status === "Cancelled") || (a.startsAt ?? "").localeCompare(b.startsAt ?? "") || a.code.localeCompare(b.code);

/**
 * "Hôm nay": kế hoạch ngày làm của các vùng người dùng được xem, theo ngày (mặc định hôm nay). Bấm một kế hoạch để xem người
 * tham gia, chấm công và ghi nhận. Chủ HTX và Quản lý vùng tạo kế hoạch Ươm giống và Thả giống; kế hoạch Thu hoạch đến từ KHT
 * và chỉ xem ở đây. Thông báo mở thẳng kế hoạch bằng `?plan=<id>`.
 */
function Today() {
  const can = useBusinessPermission();
  const linked = new URLSearchParams(useLocation().search).get("plan");
  const [day, setDay] = useState(todayIso);
  const [selected, setSelected] = useState<string | null>(linked);
  const [creating, setCreating] = useState(false);
  const list = useLoad(() => workDayPlans(day, day), [day]);

  /** Ngày đang xem theo ngày của kế hoạch vừa mở hoặc vừa tạo (kể cả từ thông báo), để "Quay lại" về đúng danh sách. */
  const changed = (plan: WorkDayPlan) => { if (plan.workDate !== day) setDay(plan.workDate); };
  const goBack = () => {
    if (creating) setCreating(false); else setSelected(null);
    void list.reload();
  };
  const footer = !creating && !selected && can("WORK_ASSIGNMENTS", "Create")
    ? <Button size="large" fullWidth onClick={() => setCreating(true)}>Tạo kế hoạch ngày làm</Button> : undefined;

  return <ManagePage title="Hôm nay" footer={footer} onBack={selected || creating ? goBack : undefined}>
    {creating ? <WorkDayPlanForm day={day} onSaved={plan => { setCreating(false); setSelected(plan.id); changed(plan); }} />
      : selected ? <WorkDayPlanDetail key={selected} planId={selected} onChanged={changed} />
        : <>
          <DateField label="Ngày làm việc" value={day} onChange={value => { if (value) setDay(value); }} />
          <div className="button-stack"><p className="form__hint">Kế hoạch ngày làm của các vùng bạn được xem. Bấm một kế hoạch để mời người, chấm công và ghi nhận.</p></div>
          <Loadable data={list.data} error={list.error} reload={() => void list.reload()}>{items => items.length
            ? <Rows>{[...items].sort(byOrder).map(p => <Row key={p.id}
              title={`${p.code} · ${KIND_TEXT[p.kind]}`}
              meta={`${planPlace(p)} · ${planHours(p)} · ${peopleText(p)}`}
              badge={<Badge {...planStatus(p.status)} />}
              onClick={() => setSelected(p.id)} />)}</Rows>
            : <Empty title="Chưa có kế hoạch trong ngày" text="Chỉ hiển thị kế hoạch của các vùng bạn có quyền." />}</Loadable>
          <div className="button-stack"><Button fullWidth variant="secondary" size="large" onClick={() => void list.reload()}>Tải lại</Button></div>
        </>}
  </ManagePage>;
}
