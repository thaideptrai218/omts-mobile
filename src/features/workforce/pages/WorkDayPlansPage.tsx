import type { PlanKind, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { useState } from "react";
import { Button, useLocation, useNavigate } from "zmp-ui";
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
import { peopleText, planHours, planKindText, planPlace, planStatus, workPlansPath } from "@/features/workforce/utils/workPlanText";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { todayIso } from "@/utils/format";

export default function WorkDayPlansPage() { return <WorkforceGate mode="manager"><Today /></WorkforceGate>; }

/** Kế hoạch đang làm trước, đã hủy cuối; trong mỗi nhóm theo giờ bắt đầu rồi mã. */
const byOrder = (a: WorkDayPlan, b: WorkDayPlan) =>
  Number(a.status === "Cancelled") - Number(b.status === "Cancelled") || (a.startsAt ?? "").localeCompare(b.startsAt ?? "") || a.code.localeCompare(b.code);

/**
 * "Hôm nay": kế hoạch ngày làm của các vùng người dùng được xem, theo ngày (mặc định hôm nay). Bấm một kế hoạch để xem người
 * tham gia, chấm công và ghi nhận. Chủ HTX và Quản lý vùng tạo kế hoạch Ươm giống, Thả giống và Việc khác; Chủ HTX còn tạo kế hoạch Thu hoạch
 * cho một yêu cầu mua (`?create=Harvest&request=<id>` mở thẳng form chỉ cho yêu cầu đó, không chọn yêu cầu khác hay thêm đơn mới). Kế hoạch Thu hoạch của KHT chỉ xem ở đây. Ngày và kế hoạch đang xem nằm trên đường dẫn (`?date=&plan=<id>`): thông báo mở thẳng kế hoạch, và màn
 * Thả giống mở từ kế hoạch quay lại đúng chi tiết kế hoạch. Đổi ngày hay kế hoạch thay mục lịch sử hiện tại, không thêm mục mới.
 */
function Today() {
  const can = useBusinessPermission();
  const navigate = useNavigate();
  const query = new URLSearchParams(useLocation().search);
  const day = query.get("date") || todayIso();
  const selected = query.get("plan");
  const createKind = query.get("create") as PlanKind | null;
  const createRequest = query.get("request");
  const [creating, setCreating] = useState(!!createKind);
  const list = useLoad(() => workDayPlans(day, day), [day]);

  const go = (nextDay: string, plan: string | null) => navigate(workPlansPath(nextDay, plan), { replace: true, animate: false });
  /** Ngày đang xem theo ngày của kế hoạch vừa mở hoặc vừa tạo (kể cả từ thông báo), để "Quay lại" về đúng danh sách. */
  const changed = (plan: WorkDayPlan) => { if (plan.workDate !== day) go(plan.workDate, selected); };
  const goBack = () => {
    if (creating) setCreating(false); else go(day, null);
    void list.reload();
  };
  const footer = !creating && !selected && can("WORK_ASSIGNMENTS", "Create")
    ? <Button size="large" fullWidth onClick={() => setCreating(true)}>Tạo kế hoạch ngày làm</Button> : undefined;

  return <ManagePage title="Hôm nay" footer={footer} onBack={selected || creating ? goBack : undefined}>
    {creating ? <WorkDayPlanForm day={day} initialKind={createKind ?? undefined} initialRequestId={createRequest}
      onSaved={plan => { setCreating(false); go(plan.workDate, plan.id); }} />
      : selected ? <WorkDayPlanDetail key={selected} planId={selected} onChanged={changed} />
        : <>
          <DateField label="Ngày làm việc" value={day} onChange={value => { if (value) go(value, null); }} />
          <div className="button-stack"><p className="form__hint">Kế hoạch ngày làm của các vùng bạn được xem. Bấm một kế hoạch để mời người, chấm công và ghi nhận.</p></div>
          <Loadable data={list.data} error={list.error} reload={() => void list.reload()}>{items => items.length
            ? <Rows>{[...items].sort(byOrder).map(p => <Row key={p.id}
              title={`${p.code} · ${planKindText(p)}`}
              meta={`${planPlace(p)} · ${planHours(p)} · ${peopleText(p)}`}
              badge={<Badge {...planStatus(p.status)} />}
              onClick={() => go(day, p.id)} />)}</Rows>
            : <Empty title="Chưa có kế hoạch trong ngày" text="Chỉ hiển thị kế hoạch của các vùng bạn có quyền." />}</Loadable>
          <div className="button-stack"><Button fullWidth variant="secondary" size="large" onClick={() => void list.reload()}>Tải lại</Button></div>
        </>}
  </ManagePage>;
}
