import type { MyWorkDayInvitation } from "@/features/workforce/models/WorkDayInvitation";
import type { InvitationView } from "@/features/workforce/utils/invitationText";
import { Button, Icon } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import { Facts } from "@/components/Facts/Facts";
import { dayTime, KIND_TEXT, planHours, planPlace } from "@/features/workforce/utils/workPlanText";
import { date } from "@/utils/format";
import "@/features/workforce/styles/workforce.scss";

/** Việc của kế hoạch: "Thu hoạch", "Thả giống"... hoặc tên loại việc khác. */
export const workOf = (row: MyWorkDayInvitation) => (row.kind === "Other" ? row.jobType?.name ?? "Việc khác" : KIND_TEXT[row.kind]);

/** Mã phần tử của thẻ lời mời, để thông báo cuộn tới đúng thẻ. */
export const invitationCardId = (planId: string) => `invitation-${planId}`;

/**
 * Một lời mời làm việc: kế hoạch (mã, việc, nơi, ngày giờ, người phụ trách, ghi chú), nhãn trạng thái, đếm ngược hạn trả lời và hai nút
 * xếp dọc. Nút khóa khi `view` nói hết hạn hoặc khi đang gửi (`busy`). `focused`: lời mời của thông báo vừa bấm.
 */
export function InvitationCard({ row, view, focused, busy, onAccept, onDecline }: {
  row: MyWorkDayInvitation;
  view: InvitationView;
  focused: boolean;
  busy: boolean;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const answerable = view.canAccept || view.canDecline;
  return <div className={`card form invitation-card${focused ? " invitation-card--focus" : ""}`} id={invitationCardId(row.planId)}>
    <h3 className="block__title">{row.planCode} · {workOf(row)}</h3>
    <div><Badge {...view.label} /></div>
    {view.countdown && <p className="invitation-card__countdown" role="timer"><Icon icon="zi-clock-1" /> <span>{view.countdown}</span></p>}
    <Facts items={[
      ["Nơi làm", `${planPlace(row)}${row.raft ? `, vùng ${row.zone.name}` : ""}`],
      ["Thời gian", `${date(row.workDate)}, ${planHours(row)}`],
      ["Người phụ trách", row.responsible.name],
      ["Hạn trả lời", answerable && row.deadline ? dayTime(row.deadline) : null],
      ["Ghi chú", row.note],
      ["Lý do từ chối", row.state === "Declined" ? row.reason : null],
    ]} />
    {answerable && <div className="action-row">
      {view.canAccept && <Button size="large" disabled={busy} onClick={onAccept}>{view.acceptText}</Button>}
      {view.canDecline && <Button size="large" variant="secondary" disabled={busy} onClick={onDecline}>Từ chối</Button>}
    </div>}
  </div>;
}
