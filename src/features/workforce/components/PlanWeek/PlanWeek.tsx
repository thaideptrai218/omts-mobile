import type { PlanKind, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { useState } from "react";
import { Button, Select } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import { Chips } from "@/components/Chips/Chips";
import { Empty } from "@/components/Empty/Empty";
import { Loadable } from "@/components/Loadable/Loadable";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { workDayPlanDetails, workDayPlans } from "@/features/workforce/services/workDayPlanService";
import { dayTitle, peopleOfWeek, weekDays, weekTitle } from "@/features/workforce/utils/planWeek";
import { byPlanOrder, KIND_TEXT, peopleText, planHours, planKindText, planPlace, planStatus, shiftDay } from "@/features/workforce/utils/workPlanText";
import { useLoad } from "@/hooks/useLoad";
import { todayIso } from "@/utils/format";
import "@/features/workforce/styles/workforce.scss";

type View = "plans" | "people";
const VIEWS: [View, string][] = [["plans", "Theo kế hoạch"], ["people", "Theo người làm"]];
const ANY = "all";

/** Lịch làm việc cả tuần của các vùng được xem: kế hoạch từng ngày, hoặc mỗi người có việc ngày nào. */
export function PlanWeek({ monday, onWeek, onOpen }: { monday: string; onWeek: (day: string) => void; onOpen: (plan: WorkDayPlan) => void }) {
  const [view, setView] = useState<View>("plans");
  const [kind, setKind] = useState<PlanKind | typeof ANY>(ANY);
  const days = weekDays(monday);
  const week = useLoad(() => workDayPlans(days[0], days[6]), [monday]);

  return <>
    <div className="card form">
      <p className="block__title">Tuần {weekTitle(monday)}</p>
      <div className="action-row">
        <Button size="large" variant="secondary" onClick={() => onWeek(shiftDay(monday, -7))}>Tuần trước</Button>
        <Button size="large" variant="secondary" onClick={() => onWeek(shiftDay(monday, 7))}>Tuần sau</Button>
      </div>
      <Select label="Loại việc" value={kind} closeOnSelect onChange={v => setKind(v as PlanKind | typeof ANY)}>
        <Select.Option value={ANY} title="Tất cả" />
        {Object.entries(KIND_TEXT).map(([key, text]) => <Select.Option key={key} value={key} title={text} />)}
      </Select>
    </div>
    <Chips options={VIEWS} value={view} onChange={setView} />
    <Loadable data={week.data} error={week.error} reload={() => void week.reload()}>{all => {
      const plans = all.filter(p => kind === ANY || p.kind === kind);
      if (!plans.length) return <Empty title="Tuần này chưa có kế hoạch" text="Chỉ hiển thị kế hoạch của các vùng bạn có quyền." />;
      if (view === "people") return <People plans={plans} onOpen={onOpen} />;
      return <>{days.map(day => {
        const list = plans.filter(p => p.workDate === day).sort(byPlanOrder);
        return <Section key={day} title={day === todayIso() ? `${dayTitle(day)} (hôm nay)` : dayTitle(day)}>
          {list.length
            ? <Rows>{list.map(p => <Row key={p.id} title={`${p.code} · ${planKindText(p)}`} meta={`${planPlace(p)} · ${planHours(p)} · ${peopleText(p)}`}
              badge={<Badge {...planStatus(p.status)} />} onClick={() => onOpen(p)} />)}</Rows>
            : <p className="form__hint">Chưa có kế hoạch.</p>}
        </Section>;
      })}</>;
    }}</Loadable>
  </>;
}

/** Danh sách kế hoạch không có người làm nên phải đọc chi tiết từng kế hoạch còn hiệu lực. */
function People({ plans, onOpen }: { plans: WorkDayPlan[]; onOpen: (plan: WorkDayPlan) => void }) {
  const ids = plans.filter(p => p.status !== "Cancelled").map(p => p.id);
  const details = useLoad(() => workDayPlanDetails(ids), [ids.join(",")]);
  return <Loadable data={details.data} error={details.error} reload={() => void details.reload()}>{items => {
    const people = peopleOfWeek(items);
    if (!people.length) return <Empty title="Chưa có ai được mời" text="Mở một kế hoạch để mời người làm." />;
    return <>{people.map(person => <Section key={person.id} title={person.name}>
      <Rows>{person.jobs.map(({ plan, waiting }) => <Row key={plan.id} title={`${dayTitle(plan.workDate)} · ${planKindText(plan)}`}
        meta={`${plan.code} · ${planPlace(plan)} · ${planHours(plan)}`} badge={waiting ? <Badge text="Chờ trả lời" tone="warning" /> : undefined}
        onClick={() => onOpen(plan)} />)}</Rows>
    </Section>)}</>;
  }}</Loadable>;
}
