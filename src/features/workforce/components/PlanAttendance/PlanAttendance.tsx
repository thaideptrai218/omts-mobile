import type { AttendanceSessionLive } from "@/features/workforce/models/AttendanceSession";
import type { AttendanceMethod, PlanAttendanceAction, PlanMember, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import type { Label } from "@/models/UI";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Button, Input, Sheet, useSnackbar } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import FormError from "@/components/FormError/FormError";
import { Section } from "@/components/Section/Section";
import { AttendanceMarkSheet } from "@/features/workforce/components/AttendanceMarkSheet/AttendanceMarkSheet";
import { LockPlanSheet } from "@/features/workforce/components/LockPlanSheet/LockPlanSheet";
import { AttendanceSessionScreen } from "@/features/workforce/components/AttendanceSessionScreen/AttendanceSessionScreen";
import NativePicker from "@/features/workforce/components/NativePicker/NativePicker";
import { useManualRecord } from "@/features/workforce/hooks/useManualRecord";
import { currentAttendanceSession, openAttendanceSession } from "@/features/workforce/services/workDayPlanService";
import { crewStart } from "@/features/workforce/services/workforceService";
import { canOpenSession, isEndedSession } from "@/features/workforce/utils/attendanceSession";
import { attendanceStatus, clock } from "@/features/workforce/utils/workText";
import { askResponsibleText, attendanceOpen, canLockPlan, isConfirmed, isOpenPlan, type PlanLockRequest, planLockRequestOf } from "@/features/workforce/utils/workPlanText";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { isApiError } from "@/services/errors";
import { insideZalo, openZaloPermissionSetting, zaloAccessTokenOrNull, zaloLocationTokenOrNull } from "@/services/zaloService";
import { errorText } from "@/utils/errorText";
import { date, todayIso } from "@/utils/format";
import "@/features/workforce/styles/workforce.scss";

const METHOD_TEXT: Partial<Record<AttendanceMethod, string>> = {
  PlanCode: "tự quét mã", Manual: "điểm danh hộ", CrewStart: "giờ bắt đầu của tổ", QrCode: "quét mã cá nhân", Request: "theo yêu cầu đã duyệt", Correction: "sửa giờ",
};
const how = (method: AttendanceMethod | null | undefined) => (method && METHOD_TEXT[method] ? ` (${METHOD_TEXT[method]})` : "");
const status = (m: PlanMember): Label => attendanceStatus({ checkedInAt: m.checkInAt ?? null, checkedOutAt: m.checkOutAt ?? null });

/** Phiên đang hiện trên màn toàn màn: chiều (vào hoặc ra ca) và dữ liệu đầu tiên của phiên. */
type Shown = { action: PlanAttendanceAction; live: AttendanceSessionLive };

/**
 * Điểm danh của kế hoạch: người phụ trách hoặc Chủ HTX mở phiên "Bắt đầu ngày làm (mở mã vào ca)" / "Mở mã ra ca" trong ngày làm, khi kế hoạch đã chốt người
 * hoặc đang làm (`allowed.canTakeAttendance`). "Chốt người" là bước riêng ở cuối trang, làm trước (chốt 09/12/2026). Mở phiên lấy vị trí của người mở (Zalo) làm nơi
 * điểm danh, rồi hiện mã QR toàn màn cho người trong kế hoạch quét; ai không quét được thì ghi tay. Đã có phiên mở thì vào thẳng phiên đó, không hỏi vị trí lại.
 * Chưa chốt người thì nút bị khóa kèm lời nhắc chốt người trước. "Bắt đầu cả tổ" (LABOR-04.8) giữ cho người có quyền chấm công khi không có mặt ở bè lúc tổ bắt đầu.
 */
export function PlanAttendance({ plan, onPlan, onRefresh }: { plan: WorkDayPlan; onPlan: (plan: WorkDayPlan) => void; onRefresh: () => Promise<void> }) {
  const can = useBusinessPermission();
  const { openSnackbar } = useSnackbar();
  const manual = useManualRecord(plan, onPlan);
  const crew = (plan.members ?? []).filter(m => isConfirmed(m.state) && m.assignmentId);
  const today = todayIso();
  const taking = !!plan.allowed.canTakeAttendance;
  const canOpen = canOpenSession(plan, today);
  const crewStarting = plan.workDate === today && isOpenPlan(plan) && can("ATTENDANCE", "Create", plan.zone.id);
  // Chiều đang hỏi xác nhận mở phiên (null: không hỏi) và phiên đang hiện toàn màn.
  const [asking, setAsking] = useState<PlanAttendanceAction | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [locationHelp, setLocationHelp] = useState(false);
  // Máy chủ từ chối mở phiên vì kế hoạch chưa chốt (bản kế hoạch trên màn đã cũ): mời chốt người ngay.
  const [lockAsk, setLockAsk] = useState<PlanLockRequest | null>(null);
  const [starting, setStarting] = useState(false);
  const [startTime, setStartTime] = useState("");
  const [reason, setReason] = useState("");

  // Người đã xác nhận mà chưa có giờ nào: "Bắt đầu cả tổ" ghi giờ vào cho tất cả những người này cùng lúc.
  const notStarted = crew.filter(m => !m.checkInAt && !m.checkOutAt);
  const startCrew = async () => {
    if (busy || !plan.raft) return;
    if (!startTime || !reason.trim()) { setError("Nhập giờ đội bắt đầu và lý do."); return; }
    setBusy(true);
    setError("");
    try {
      const result = await crewStart({ raftId: plan.raft.id, startTime, reason: reason.trim(), employeeIds: notStarted.map(m => m.employeeId) });
      setStarting(false);
      setReason("");
      openSnackbar({ text: `Đã ghi giờ vào lúc ${startTime} cho ${result.length} người.`, type: "success", duration: 4000 });
      await onRefresh();
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };

  // Bấm "Bắt đầu ngày làm" hoặc "Mở mã ra ca": phiên còn mở thì vào thẳng (không hỏi vị trí); chưa có phiên (404) hoặc phiên cũ đã hết giờ mà chưa đóng thì mở phiên mới (máy chủ đóng phiên cũ),
  // nên hỏi xác nhận trước khi xin vị trí.
  const begin = async (action: PlanAttendanceAction) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setLocationHelp(false);
    try {
      const live = await currentAttendanceSession(plan.id, action);
      if (isEndedSession(live.session)) setAsking(action);
      else setShown({ action, live });
    } catch (e) {
      const lock = planLockRequestOf(e);
      if (lock) setLockAsk(lock);
      else if (isApiError(e) && e.status === 404) setAsking(action);
      else setError(errorText(e));
    } finally { setBusy(false); }
  };
  // Đã giải thích mục đích ở hộp xác nhận, giờ mới xin vị trí của Zalo và mở phiên. Không có vị trí thì máy chủ trả LOCATION_REQUIRED (trừ khi HTX tắt kiểm tra vị trí).
  const open = async () => {
    if (!asking || busy) return;
    const action = asking;
    setBusy(true);
    setError("");
    setLocationHelp(false);
    try {
      // Không lấy được token trong Zalo (từ chối quyền, Zalo lỗi tạm) thì vẫn gửi không kèm token: máy chủ trả LOCATION_REQUIRED (hoặc mở phiên nếu HTX không bắt buộc vị trí).
      const [access, location] = await Promise.all([zaloAccessTokenOrNull(), zaloLocationTokenOrNull()]);
      if (!access && !insideZalo()) { setError("Chỉ mở mã được khi mở app trong Zalo."); return; }
      const opened = await openAttendanceSession(plan.id, { action, zaloAccessToken: access ?? undefined, locationToken: location ?? undefined });
      setAsking(null);
      setShown({ action, live: { ...opened, scanned: [], refused: [] } });
      void onRefresh();
    } catch (e) {
      const lock = planLockRequestOf(e);
      if (lock) { setAsking(null); setLockAsk(lock); return; }
      if (isApiError(e) && e.details.reasonCode === "SESSION_ALREADY_OPEN") {
        try { setShown({ action, live: await currentAttendanceSession(plan.id, action) }); setAsking(null); return; } catch { /* hiện lỗi bên dưới */ }
      }
      setLocationHelp(isApiError(e) && (e.details.reasonCode === "LOCATION_REQUIRED" || e.details.field === "Location token"));
      setError(errorText(e));
    } finally { setBusy(false); }
  };

  if (!crew.length) return null;
  const checkedIn = crew.filter(m => m.checkInAt).length;
  const checkedOut = crew.filter(m => m.checkOutAt).length;
  return <Section title="Điểm danh">
    <p className="form__hint">{canOpen
      ? `Đã vào ca ${checkedIn}/${crew.length}, đã ra ca ${checkedOut}/${crew.length}. Bấm “Bắt đầu ngày làm” để mở mã vào ca cho mọi người tự quét, cuối ngày mở mã ra ca; ai không quét được thì bấm điểm danh hộ.${plan.kind === "Harvest" ? " Lưu lô thu hoạch của bè thì ai còn trong ca được ghi ra ca luôn." : ""}`
      : taking
        ? `Đã vào ca ${checkedIn}/${crew.length}, đã ra ca ${checkedOut}/${crew.length}. Mã QR chỉ mở được trong ngày làm (${date(plan.workDate)}); ai chưa có giờ thì bấm điểm danh hộ.`
        : "Người phụ trách chốt người trước, rồi trong ngày làm bấm “Bắt đầu ngày làm” để mở mã QR vào ca."}</p>
    {canOpen && <div className="action-row">
      <Button size="large" disabled={busy} onClick={() => void begin("CheckIn")}>Bắt đầu ngày làm (mở mã vào ca)</Button>
      <Button size="large" variant="secondary" disabled={busy} onClick={() => void begin("CheckOut")}>Mở mã ra ca</Button>
    </div>}
    {!asking && !starting && <FormError text={error} />}
    {!taking && !attendanceOpen(plan) && isOpenPlan(plan) && plan.allowed.canLock && <div className="button-stack">
      <Button fullWidth size="large" disabled>Chốt người trước</Button>
      <p className="form__hint">Bấm “Chốt người” ở cuối trang trước. Chốt xong, trong ngày làm mới bắt đầu ngày làm (mở mã vào ca) và điểm danh hộ được.</p>
    </div>}
    {crewStarting && plan.raft && notStarted.length > 0 && <div className="button-stack">
      <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => { setError(""); setStartTime(""); setReason(""); setStarting(true); }}>Bắt đầu cả tổ ({notStarted.length} người)</Button>
    </div>}
    <div className="workforce-cards">{crew.map(m => <div className="card form" key={m.id}>
      <p className="block__title">{m.name}{m.code ? ` · ${m.code}` : ""}</p>
      <div><Badge {...status(m)} /></div>
      <p className="form__hint">Vào: {clock(m.checkInAt)}{how(m.checkInMethod)} · Ra: {clock(m.checkOutAt)}{how(m.checkOutMethod)}</p>
      {taking && !m.checkOutAt && <div className="action-row">
        {!m.checkInAt && <Button size="large" variant="secondary" disabled={busy || manual.busy} onClick={() => manual.open(m, false)}>Vào ca hộ</Button>}
        <Button size="large" variant="secondary" disabled={busy || manual.busy} onClick={() => manual.open(m, true)}>Ra ca hộ</Button>
      </div>}
    </div>)}</div>
    <ConfirmSheet visible={asking !== null} busy={busy} title={asking === "CheckOut" ? "Mở mã ra ca?" : "Bắt đầu ngày làm?"} confirmText={asking === "CheckOut" ? "Mở mã ra ca" : "Mở mã vào ca"}
      message={<>
        <p>{asking === "CheckIn" ? "Bắt đầu ngày làm là mở mã QR vào ca cho đội tự quét. " : ""}Zalo sẽ hỏi quyền dùng vị trí của bạn. Vị trí của bạn lúc này là nơi điểm danh: mọi người phải đứng gần đây khi quét mã mới được ghi giờ. Hãy mở mã khi bạn đang ở chỗ làm.</p>
        <FormError text={error} />
        {locationHelp && <Button fullWidth size="large" variant="secondary" onClick={() => void openZaloPermissionSetting()}>Mở cài đặt quyền vị trí</Button>}
      </>}
      onClose={() => { if (!busy) { setAsking(null); setError(""); setLocationHelp(false); } }} onConfirm={() => void open()} />
    <LockPlanSheet request={lockAsk} canLock={canLockPlan(plan)} askText={askResponsibleText(plan)} onClose={() => setLockAsk(null)}
      onLocked={(code) => { setLockAsk(null); void onRefresh(); openSnackbar({ text: `Đã chốt người ${code}. Bấm “Bắt đầu ngày làm” để mở mã vào ca.`, type: "success", duration: 5000 }); }} />
    {shown && createPortal(<AttendanceSessionScreen plan={plan} action={shown.action} initial={shown.live} onPlan={onPlan} onRefresh={onRefresh} onClose={() => setShown(null)} />, document.body)}
    <Sheet visible={starting} onClose={() => { if (!busy) setStarting(false); }} autoHeight mask handler title="Bắt đầu cả tổ">
      <div className="sheet-form form workforce-sheet">
        <p className="form__hint">Ghi giờ vào cho {notStarted.length} người chưa vào ca của {plan.raft ? `bè ${plan.raft.code}` : "kế hoạch"}: {notStarted.map(m => m.name).join(", ")}. Dùng khi bạn không có mặt ở bè lúc đội bắt đầu; giờ vào ghi theo giờ bạn nhập, kèm lý do.</p>
        <NativePicker label="Giờ đội bắt đầu (bắt buộc)" type="time" value={startTime} hint="Không được sau giờ hiện tại." disabled={busy} onChange={setStartTime} />
        <Input.TextArea label="Lý do (bắt buộc)" maxLength={1000} value={reason} disabled={busy} onChange={e => setReason(e.target.value)} />
        <FormError text={error} />
        <div className="sheet-actions">
          <Button fullWidth size="large" disabled={busy} loading={busy} onClick={() => void startCrew()}>Ghi giờ vào cho cả tổ</Button>
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setStarting(false)}>Không, quay lại</Button>
        </div>
      </div>
    </Sheet>
    <AttendanceMarkSheet mark={manual.mark} busy={manual.busy} error={manual.error} reasonRequired={manual.reasonRequired} reason={manual.reason}
      onReason={manual.setReason} onRecord={() => void manual.record()} onClose={manual.close} />
  </Section>;
}
