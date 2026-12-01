import type { AttendanceMethod, PlanAttendanceAction, PlanMember, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import type { Label } from "@/models/UI";
import { useState } from "react";
import { Button, Input, Sheet, useSnackbar } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import FormError from "@/components/FormError/FormError";
import { Section } from "@/components/Section/Section";
import { AttendanceMarkSheet, type AttendanceMark } from "@/features/workforce/components/AttendanceMarkSheet/AttendanceMarkSheet";
import NativePicker from "@/features/workforce/components/NativePicker/NativePicker";
import { PlanAttendanceCode } from "@/features/workforce/components/PlanAttendanceCode/PlanAttendanceCode";
import { recordForMember } from "@/features/workforce/services/workDayPlanService";
import { crewStart } from "@/features/workforce/services/workforceService";
import { attendanceStatus, clock } from "@/features/workforce/utils/workText";
import { attendanceOpen, isConfirmed, isOpenPlan, notLockedPlan, planPlace, supportsLocking } from "@/features/workforce/utils/workPlanText";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { errorText } from "@/utils/errorText";
import { todayIso } from "@/utils/format";
import "@/features/workforce/styles/workforce.scss";

type Mark = AttendanceMark & { memberId: string };

const METHOD_TEXT: Partial<Record<AttendanceMethod, string>> = { PlanCode: "tự quét mã", Manual: "điểm danh hộ", CrewStart: "giờ bắt đầu của tổ", QrCode: "quét mã cá nhân" };
const how = (method: AttendanceMethod | null | undefined) => (method && METHOD_TEXT[method] ? ` (${METHOD_TEXT[method]})` : "");
const status = (m: PlanMember): Label => attendanceStatus({ checkedInAt: m.checkInAt ?? null, checkedOutAt: m.checkOutAt ?? null });

/**
 * Điểm danh của kế hoạch (quyết định 29/11/2026, thay cho việc quét mã QR cá nhân của nhân viên): người phụ trách hoặc Chủ HTX chọn tạo mã QR vào ca hoặc
 * mã QR ra ca, người đã xác nhận trong kế hoạch tự quét; ai không quét được thì người phụ trách điểm danh hộ. Chỉ khi kế hoạch đã chốt (hoặc
 * đang làm) mới mở (`allowed.canTakeAttendance`); chưa chốt thì nút bị khóa kèm lời nhắc chốt lịch. "Bắt đầu cả tổ" (LABOR-04.8) giữ cho người có quyền chấm công khi không có mặt ở bè lúc tổ bắt đầu.
 */
export function PlanAttendance({ plan, onPlan, onRefresh, onNeedLock }: {
  plan: WorkDayPlan;
  onPlan: (plan: WorkDayPlan) => void;
  onRefresh: () => Promise<void>;
  /** Một thao tác bị từ chối vì lịch chưa chốt (dữ liệu trên màn đã cũ): màn chứa mở hộp "Chốt lịch ngay" kèm câu của máy chủ. */
  onNeedLock: (reason: string) => void;
}) {
  const can = useBusinessPermission();
  const { openSnackbar } = useSnackbar();
  const crew = (plan.members ?? []).filter(m => isConfirmed(m.state) && m.assignmentId);
  const taking = !!plan.allowed.canTakeAttendance;
  const crewStarting = plan.workDate === todayIso() && isOpenPlan(plan) && can("ATTENDANCE", "Create", plan.zone.id);
  const [code, setCode] = useState<PlanAttendanceAction | null>(null);
  const [mark, setMark] = useState<Mark | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [startTime, setStartTime] = useState("");
  const [reason, setReason] = useState("");

  // Lịch chưa chốt mà máy chủ từ chối (409 PLAN_NOT_LOCKED): người có quyền chốt được mời "Chốt lịch ngay", rồi làm lại thao tác.
  const needLock = (e: unknown) => {
    if (!notLockedPlan(e) || !plan.allowed.canLock) return false;
    setStarting(false);
    setMark(null);
    setCode(null);
    onNeedLock(errorText(e));
    return true;
  };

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
    } catch (e) { if (!needLock(e)) setError(errorText(e)); } finally { setBusy(false); }
  };

  const record = async () => {
    if (!mark || busy) return;
    setBusy(true);
    setError("");
    try {
      const updated = await recordForMember(plan.id, mark.memberId, mark.out ? "CheckOut" : "CheckIn");
      setMark(null);
      onPlan(updated);
      const done = updated.members?.find(m => m.id === mark.memberId);
      const at = mark.out ? done?.checkOutAt : done?.checkInAt;
      openSnackbar({ text: `Đã điểm danh hộ ${mark.name}: ${mark.out ? "ra ca" : "vào ca"}${at ? ` lúc ${clock(at)}` : ""}.`, type: "success", duration: 4000 });
    } catch (e) { if (!needLock(e)) setError(errorText(e)); } finally { setBusy(false); }
  };

  if (!crew.length) return null;
  // Backend có bước chốt lịch: chưa chốt thì mã QR, điểm danh hộ và "Bắt đầu cả tổ" đều bị khóa.
  const gated = supportsLocking(plan) && !attendanceOpen(plan) && isOpenPlan(plan);
  const startable = crewStarting && !!plan.raft && notStarted.length > 0;
  const checkedIn = crew.filter(m => m.checkInAt).length;
  const checkedOut = crew.filter(m => m.checkOutAt).length;
  return <Section title="Điểm danh">
    <p className="form__hint">{taking
      ? `Đã vào ca ${checkedIn}/${crew.length}, đã ra ca ${checkedOut}/${crew.length}. Tạo mã cho mọi người tự quét; ai không quét được thì bấm điểm danh hộ.`
      : supportsLocking(plan)
        ? "Người phụ trách kế hoạch tạo mã QR điểm danh trong ngày làm, sau khi đã chốt lịch."
        : "Người phụ trách kế hoạch tạo mã QR điểm danh trong ngày làm, khi kế hoạch đã đủ người hoặc đang làm."}</p>
    {taking && <div className="action-row">
      <Button size="large" disabled={busy} onClick={() => setCode("CheckIn")}>Tạo mã vào ca</Button>
      <Button size="large" variant="secondary" disabled={busy} onClick={() => setCode("CheckOut")}>Tạo mã ra ca</Button>
    </div>}
    {gated && (plan.allowed.canLock || startable) && <div className="button-stack">
      <Button fullWidth size="large" disabled>Chốt lịch trước</Button>
      <p className="form__hint">{plan.allowed.canLock
        ? "Mã QR điểm danh, điểm danh hộ và “Bắt đầu cả tổ” chỉ mở sau khi bạn chốt lịch ở cuối trang."
        : "Mã QR điểm danh, điểm danh hộ và “Bắt đầu cả tổ” chỉ mở sau khi người phụ trách kế hoạch chốt lịch."}</p>
    </div>}
    {!gated && startable && <div className="button-stack">
      <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => { setError(""); setStartTime(""); setReason(""); setStarting(true); }}>Bắt đầu cả tổ ({notStarted.length} người)</Button>
    </div>}
    <div className="workforce-cards">{crew.map(m => <div className="card form" key={m.id}>
      <p className="block__title">{m.name}{m.code ? ` · ${m.code}` : ""}</p>
      <div><Badge {...status(m)} /></div>
      <p className="form__hint">Vào: {clock(m.checkInAt)}{how(m.checkInMethod)} · Ra: {clock(m.checkOutAt)}{how(m.checkOutMethod)}</p>
      {taking && !m.checkOutAt && <div className="action-row">
        {!m.checkInAt && <Button size="large" variant="secondary" disabled={busy} onClick={() => { setError(""); setMark({ memberId: m.id, name: m.name, detail: planPlace(plan), out: false, checkedIn: false }); }}>Vào ca hộ</Button>}
        <Button size="large" variant="secondary" disabled={busy} onClick={() => { setError(""); setMark({ memberId: m.id, name: m.name, detail: planPlace(plan), out: true, checkedIn: !!m.checkInAt }); }}>Ra ca hộ</Button>
      </div>}
    </div>)}</div>
    <PlanAttendanceCode plan={plan} action={code} onClose={() => setCode(null)} onRefresh={onRefresh} onNotLocked={needLock} />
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
    <AttendanceMarkSheet mark={mark} busy={busy} error={starting ? "" : error} onRecord={() => void record()} onClose={() => setMark(null)} />
  </Section>;
}
