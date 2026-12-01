import type { MyWorkDayInvitation } from "@/features/workforce/models/WorkDayInvitation";
import type { Label } from "@/models/UI";
import { useState } from "react";
import { Button, useLocation, useSnackbar } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { answerWorkDayInvitation, myWorkDayInvitations } from "@/features/workforce/services/workDayInvitationService";
import { dayTime, KIND_TEXT, planHours, planPlace } from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { date } from "@/utils/format";
import "@/features/workforce/styles/workforce.scss";

/** Việc của kế hoạch: "Thu hoạch", "Thả giống"... hoặc tên loại việc khác. */
const workOf = (row: MyWorkDayInvitation) => (row.kind === "Other" ? row.jobType?.name ?? "Việc khác" : KIND_TEXT[row.kind]);

/** Trạng thái lời mời nhìn từ phía nhân viên. */
function stateLabel(row: MyWorkDayInvitation): Label {
  if (row.planStatus === "Cancelled") return { text: "Kế hoạch đã hủy", tone: "neutral" };
  switch (row.state) {
    case "Invited": return row.canAnswer ? { text: "Chờ bạn trả lời", tone: "warning" } : { text: "Hết hạn trả lời", tone: "neutral" };
    case "Accepted": return { text: "Bạn đã nhận việc", tone: "success" };
    case "ConfirmedOnBehalf": return { text: "Đã được xác nhận", tone: "success" };
    case "Declined": return { text: "Bạn đã từ chối", tone: "danger" };
    case "Expired": return { text: "Hết hạn trả lời", tone: "neutral" };
    default: return { text: "Không thành công", tone: "neutral" };
  }
}

/** Câu báo sau khi gửi câu trả lời, theo trạng thái máy chủ trả về (máy chủ quyết định, app không tự đoán). */
function answeredText(row: MyWorkDayInvitation) {
  if (row.state === "Accepted") return `Đã nhận việc kế hoạch ${row.planCode}. Người phụ trách đã được báo.`;
  if (row.state === "Declined") return `Đã từ chối kế hoạch ${row.planCode}. Người phụ trách đã được báo.`;
  return `Lời mời vào kế hoạch ${row.planCode} không còn hiệu lực: kế hoạch đã đủ người hoặc đã quá hạn trả lời.`;
}

/**
 * Lời mời làm việc của nhân viên (quyết định 30/11/2026). Thông báo "Mời làm việc" mở màn này với `?plan=` của kế hoạch, lời mời đó
 * đứng đầu, rồi tới các lời mời còn chờ trả lời. Nhân viên nhận việc hoặc từ chối (lý do không bắt buộc); máy chủ ghi phân công khi nhận
 * việc và báo người phụ trách. Lời mời đã hết hạn hay kế hoạch đã đủ người thì chỉ còn xem.
 */
export default function WorkInvitationsPage() {
  const focus = new URLSearchParams(useLocation().search).get("plan");
  const loaded = useLoad(myWorkDayInvitations, []);
  const { busy, run } = useAction();
  const { openSnackbar } = useSnackbar();
  const [choice, setChoice] = useState<{ row: MyWorkDayInvitation; accept: boolean } | null>(null);

  const rank = (row: MyWorkDayInvitation) => (row.planId === focus ? 0 : row.canAnswer ? 1 : 2);
  const answer = async (accept: boolean, reason: string) => {
    const row = choice?.row;
    if (!row) return false;
    const updated = await run(() => answerWorkDayInvitation(row.planId, { accept, reason: reason.trim() || null }));
    // Không gửi được (lời mời vừa hết hạn, đã có việc nơi khác...): tải lại để thẻ hiện đúng trạng thái trên máy chủ.
    if (!updated) {
      void loaded.reload();
      return false;
    }
    loaded.setData(rows => rows?.map(r => (r.planId === updated.planId ? updated : r)) ?? rows);
    openSnackbar({ text: answeredText(updated), type: updated.state === "Unsuccessful" ? "warning" : "success", duration: 5000 });
    setChoice(null);
    return true;
  };

  return <ManagePage title="Lời mời làm việc">
    <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>{rows => rows.length ? <div className="workforce-cards">
      {[...rows].sort((a, b) => rank(a) - rank(b)).map(row => <div className="card form" key={row.planId}>
        <h3 className="block__title">{workOf(row)} · {row.planCode}</h3>
        <div><Badge {...stateLabel(row)} /></div>
        <Facts items={[
          ["Ngày làm", date(row.workDate)],
          ["Giờ làm", planHours(row)],
          ["Nơi làm", `${planPlace(row)}${row.raft ? `, vùng ${row.zone.name}` : ""}`],
          ["Người phụ trách", row.responsible.name],
          ["Hạn trả lời", row.state === "Invited" && row.deadline ? dayTime(row.deadline) : null],
          ["Ghi chú", row.note],
          ["Lý do từ chối", row.state === "Declined" ? row.reason : null],
        ]} />
        {row.canAnswer && <div className="action-row">
          <Button size="large" disabled={busy} onClick={() => setChoice({ row, accept: true })}>Nhận việc</Button>
          <Button size="large" variant="secondary" disabled={busy} onClick={() => setChoice({ row, accept: false })}>Từ chối</Button>
        </div>}
      </div>)}
    </div> : <Empty icon="zi-calendar" title="Chưa có lời mời làm việc" text="Khi người phụ trách mời bạn vào một kế hoạch ngày làm, lời mời sẽ hiện ở đây." />}</Loadable>
    <div className="button-stack">
      <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => void loaded.reload()}>Cập nhật lời mời</Button>
    </div>
    <ConfirmSheet visible={choice?.accept === true} busy={busy} title="Nhận việc?" confirmText="Đúng, tôi nhận việc"
      message={choice && <p>Bạn nhận làm {workOf(choice.row).toLowerCase()} ở {planPlace(choice.row)} ngày {date(choice.row.workDate)} ({planHours(choice.row)}). Người phụ trách {choice.row.responsible.name} sẽ được báo.</p>}
      onClose={() => { if (!busy) setChoice(null); }} onConfirm={() => void answer(true, "")} />
    <ReasonSheet visible={choice?.accept === false} busy={busy} title="Từ chối lời mời?" confirmText="Từ chối lời mời"
      intro="Người phụ trách sẽ được báo để mời người khác. Lý do không bắt buộc."
      onClose={() => { if (!busy) setChoice(null); }} onConfirm={reason => answer(false, reason)} />
  </ManagePage>;
}
