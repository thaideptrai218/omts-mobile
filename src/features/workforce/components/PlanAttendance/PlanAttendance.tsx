import type { WorkRow } from "@/features/workforce/models/WorkAssignment";
import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { useState } from "react";
import { Button, Input, Sheet, useSnackbar } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { Section } from "@/components/Section/Section";
import { AttendanceMarkSheet, type AttendanceMark } from "@/features/workforce/components/AttendanceMarkSheet/AttendanceMarkSheet";
import NativePicker from "@/features/workforce/components/NativePicker/NativePicker";
import { checkIn, checkOut, crewStart, workList } from "@/features/workforce/services/workforceService";
import { attendanceStatus, clock, recordedText } from "@/features/workforce/utils/workText";
import { isConfirmed, isOpenPlan, planPlace } from "@/features/workforce/utils/workPlanText";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { errorText } from "@/utils/errorText";
import { todayIso } from "@/utils/format";
import "@/features/workforce/styles/workforce.scss";

type Mark = AttendanceMark & { rowId: string };

/**
 * Vào ca, ra ca của những người đã xác nhận trong kế hoạch (LABOR-04.0, 04.1): dùng đúng lời gọi và màn xác nhận của bảng
 * chấm công, nhưng phân công lấy từ kế hoạch. Chỉ ghi trong hôm nay. Máy chủ từ chối vào ca khi kế hoạch chưa đủ người, đã hủy
 * hoặc người đó không thuộc kế hoạch nào; lý do hiện nguyên trong màn xác nhận. `onRefresh` tải lại kế hoạch (vào ca đầu tiên
 * đổi kế hoạch sang Đang làm).
 */
export function PlanAttendance({ plan, onRefresh }: { plan: WorkDayPlan; onRefresh: () => Promise<void> }) {
  const can = useBusinessPermission();
  const { openSnackbar } = useSnackbar();
  const crew = (plan.members ?? []).filter(m => isConfirmed(m.state) && m.assignmentId);
  const marking = plan.workDate === todayIso() && isOpenPlan(plan) && can("ATTENDANCE", "Create", plan.zone.id);
  const rows = useLoad(() => (crew.length ? workList(plan.workDate) : Promise.resolve([] as WorkRow[])),
    [plan.id, plan.workDate, plan.rowVersion, crew.map(m => m.assignmentId).join(",")]);
  const [mark, setMark] = useState<Mark | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [startTime, setStartTime] = useState("");
  const [reason, setReason] = useState("");

  // Người đã xác nhận mà chưa có giờ vào: "Bắt đầu cả tổ" ghi giờ vào cho tất cả những người này cùng lúc.
  const notStarted = crew.filter(m => { const r = rows.data?.find(x => x.employeeId === m.employeeId); return r && !r.checkedInAt && !r.checkedOutAt; });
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
      await Promise.all([rows.reload(), onRefresh()]);
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };

  const record = async (qrCode: string | null) => {
    if (!mark || busy) return;
    const { rowId, out } = mark;
    setBusy(true);
    setError("");
    try {
      const result = await (out ? checkOut : checkIn)(rowId, { qrCode });
      setMark(null);
      openSnackbar({ text: recordedText(result, out), type: result.messageCode === "MSG-LABOR-12" ? "warning" : "success", duration: result.messageCode === "MSG-LABOR-12" ? 8000 : 4000 });
      await Promise.all([rows.reload(), onRefresh()]);
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };

  if (!crew.length) return null;
  return <Section title="Chấm công">
    <p className="form__hint">{marking
      ? "Quét mã QR chấm công trên điện thoại của nhân viên, hoặc ghi thủ công. Chỉ vào ca được khi kế hoạch đã đủ người."
      : "Chỉ ghi giờ vào, giờ ra trong ngày làm của kế hoạch đang mở, và cần quyền chấm công."}</p>
    {marking && plan.raft && notStarted.length > 0 && <div className="button-stack">
      <Button fullWidth size="large" disabled={busy} onClick={() => { setError(""); setStartTime(""); setReason(""); setStarting(true); }}>Bắt đầu cả tổ ({notStarted.length} người)</Button>
    </div>}
    <Loadable data={rows.data} error={rows.error} reload={() => void rows.reload()}>{items => <div className="workforce-cards">{crew.map(m => {
      const row = items.find(r => r.employeeId === m.employeeId);
      const detail = planPlace(plan);
      return <div className="card form" key={m.id}>
        <p className="block__title">{m.name}{m.code ? ` · ${m.code}` : ""}</p>
        {row ? <>
          <div><Badge {...attendanceStatus(row)} /></div>
          <p className="form__hint">Vào: {clock(row.checkedInAt)} · Ra: {clock(row.checkedOutAt)}</p>
          {marking && !row.checkedOutAt && <div className="action-row">
            {!row.checkedInAt && <Button size="large" disabled={busy} onClick={() => { setError(""); setMark({ rowId: row.id, name: m.name, detail, out: false, checkedIn: false }); }}>Vào ca</Button>}
            <Button size="large" variant={row.checkedInAt ? "primary" : "secondary"} disabled={busy} onClick={() => { setError(""); setMark({ rowId: row.id, name: m.name, detail, out: true, checkedIn: !!row.checkedInAt }); }}>Ra ca</Button>
          </div>}
        </> : <p className="form__hint">Chưa thấy phân công của người này trong ngày. Bấm Cập nhật để tải lại.</p>}
      </div>;
    })}</div>}</Loadable>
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
    <AttendanceMarkSheet mark={mark} busy={busy} error={starting ? "" : error} onRecord={qr => void record(qr)} onClose={() => setMark(null)} />
  </Section>;
}
