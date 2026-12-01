import type { MyWorkDayInvitation } from "@/features/workforce/models/WorkDayInvitation";
import { useEffect, useRef, useState } from "react";
import { Button, useLocation, useNavigate, useSnackbar } from "zmp-ui";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Empty } from "@/components/Empty/Empty";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { MESSAGES } from "@/constants/messages";
import { InvitationCard, invitationCardId, workOf } from "@/features/workforce/components/InvitationCard/InvitationCard";
import { answerWorkDayInvitation, myWorkDayInvitations } from "@/features/workforce/services/workDayInvitationService";
import {
  answeredText, deadlineKey, dueForReload, invitationErrorText, invitationRank, invitationView, needsTicker, PLAN_NOT_LISTED,
} from "@/features/workforce/utils/invitationText";
import { planHours, planPlace } from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { useNow } from "@/hooks/useNow";
import { date } from "@/utils/format";
import { serverNow } from "@/utils/serverClock";
import "@/features/workforce/styles/workforce.scss";

/**
 * Lời mời làm việc của nhân viên. Thông báo "Lời mời làm việc" (và các thông báo "không thành công", "lịch thay đổi") mở màn này với `?plan=`
 * của kế hoạch: lời mời đó đứng đầu và được tô viền; kế hoạch không còn trong danh sách thì có câu giải thích. Mỗi thẻ đếm ngược hạn trả lời
 * và khóa nút khi hết hạn. Nhân viên nhận việc hoặc từ chối (lý do không bắt buộc); lời mời đã từ chối đổi ý nhận việc được khi còn hạn và còn chỗ.
 * Máy chủ ghi phân công khi nhận việc, báo người phụ trách, và quyết định kết quả cuối cùng.
 */
export default function WorkInvitationsPage() {
  const focus = new URLSearchParams(useLocation().search).get("plan");
  const navigate = useNavigate();
  const loaded = useLoad(myWorkDayInvitations, [], invitationErrorText);
  const { busy, run } = useAction(invitationErrorText);
  const { openSnackbar } = useSnackbar();
  const [choice, setChoice] = useState<{ row: MyWorkDayInvitation; accept: boolean } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // `busy` chỉ đổi sau lần vẽ lại: khóa thêm bằng ref để hai lần bấm liên tiếp không gửi hai lần.
  const inFlight = useRef(false);

  // Hạn đã được tải lại một lần: từ đó chỉ `canAnswer` của máy chủ quyết định, không khóa theo đồng hồ (đồng hồ máy có thể lệch).
  const [settled, setSettled] = useState<ReadonlySet<string>>(new Set());

  const rows = loaded.data;
  // Đồng hồ chỉ chạy khi còn lời mời trả lời được với hạn ở phía trước; `now` là giờ máy chủ.
  const now = useNow(!!rows && needsTicker(rows, serverNow(), settled));
  const sessionExpired = loaded.error === MESSAGES.MSG19;

  // Hạn vừa hết trên đồng hồ: tải lại một lần để máy chủ quyết định lời mời còn trả lời được hay không.
  const dueKey = rows ? dueForReload(rows, now, settled).map(deadlineKey).join(",") : "";
  useEffect(() => {
    if (!dueKey) return;
    setSettled(previous => new Set([...previous, ...dueKey.split(",")]));
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dueKey]);

  // Mở từ thông báo: cuộn tới lời mời của kế hoạch đó sau khi danh sách hiện.
  const ready = rows !== null;
  useEffect(() => {
    if (focus && ready) document.getElementById(invitationCardId(focus))?.scrollIntoView({ block: "start" });
  }, [focus, ready]);

  const answer = async (accept: boolean, reason: string) => {
    const row = choice?.row;
    if (!row || inFlight.current) return false;
    inFlight.current = true;
    try {
      const updated = await run(() => answerWorkDayInvitation(row.planId, { accept, reason: reason.trim() || null }));
      // Thành công hay không, hộp xác nhận đều đóng: lỗi đã hiện ở thông báo, thẻ tải lại để đúng trạng thái trên máy chủ.
      setChoice(null);
      if (!updated) {
        void refresh();
        return false;
      }
      loaded.setData(list => list?.map(r => (r.planId === updated.planId ? updated : r)) ?? list);
      openSnackbar({ text: answeredText(updated, serverNow()), type: updated.state === "Unsuccessful" ? "warning" : "success", duration: 5000 });
      return true;
    } finally {
      inFlight.current = false;
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    try { await loaded.reload(); } finally { setRefreshing(false); }
  };

  if (sessionExpired) {
    return <ManagePage title="Lời mời làm việc">
      <Empty icon="zi-lock" title="Phiên đăng nhập đã hết hạn" text={MESSAGES.MSG19}
        action={<Button fullWidth size="large" onClick={() => navigate("/link")}>Liên kết lại tài khoản</Button>} />
    </ManagePage>;
  }

  return <ManagePage title="Lời mời làm việc">
    <Loadable data={rows} error={loaded.error} reload={() => void loaded.reload()}>{list => <>
      {/* Tải lại thất bại khi đã có danh sách: giữ danh sách cũ và nói rõ vì sao chưa cập nhật. */}
      <FormError text={loaded.error} />
      {focus && !list.some(r => r.planId === focus) && <p className="form__intro" role="status">{PLAN_NOT_LISTED}</p>}
      {list.length ? <div className="workforce-cards">
        {[...list].sort((a, b) => invitationRank(a, focus, now, settled.has(deadlineKey(a))) - invitationRank(b, focus, now, settled.has(deadlineKey(b)))).map(row => <InvitationCard key={row.planId}
          row={row} view={invitationView(row, now, settled.has(deadlineKey(row)))} focused={row.planId === focus} busy={busy || refreshing}
          onAccept={() => setChoice({ row, accept: true })} onDecline={() => setChoice({ row, accept: false })} />)}
      </div> : <Empty icon="zi-calendar" title="Chưa có lời mời làm việc" text="Khi người phụ trách mời bạn vào một kế hoạch ngày làm, lời mời sẽ hiện ở đây." />}
      <div className="button-stack">
        <Button fullWidth size="large" variant="secondary" disabled={busy || refreshing} loading={refreshing} onClick={() => void refresh()}>Cập nhật lời mời</Button>
      </div>
    </>}</Loadable>
    <ConfirmSheet visible={choice?.accept === true} busy={busy} title="Nhận việc?" confirmText="Đúng, tôi nhận việc"
      message={choice && <p>Bạn nhận làm {workOf(choice.row).toLowerCase()} ở {planPlace(choice.row)} ngày {date(choice.row.workDate)} ({planHours(choice.row)}). Người phụ trách {choice.row.responsible.name} sẽ được báo.</p>}
      onClose={() => { if (!busy) setChoice(null); }} onConfirm={() => void answer(true, "")} />
    <ReasonSheet visible={choice?.accept === false} busy={busy} title="Từ chối lời mời?" confirmText="Từ chối lời mời"
      intro="Người phụ trách sẽ được báo để mời người khác. Lý do không bắt buộc. Bạn vẫn đổi ý nhận việc được khi còn hạn trả lời."
      onClose={() => { if (!busy) setChoice(null); }} onConfirm={reason => answer(false, reason)} />
  </ManagePage>;
}
