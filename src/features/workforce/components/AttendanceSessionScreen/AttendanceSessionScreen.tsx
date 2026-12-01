import type { AttendanceSessionLive } from "@/features/workforce/models/AttendanceSession";
import type { PlanAttendanceAction, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, useSnackbar } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { CountdownRing } from "@/components/CountdownRing/CountdownRing";
import FormError from "@/components/FormError/FormError";
import { AttendanceMarkSheet } from "@/features/workforce/components/AttendanceMarkSheet/AttendanceMarkSheet";
import { useManualRecord } from "@/features/workforce/hooks/useManualRecord";
import { closeAttendanceSession, currentAttendanceSession, extendAttendanceSession } from "@/features/workforce/services/workDayPlanService";
import { refusedReasonText } from "@/features/workforce/utils/attendanceScanText";
import {
  canExtendSession, countdownText, distanceText, pendingMembers, POLL_MS, ringFraction, scannedText, sessionRemainingMs, sessionState, shouldReplaceCode,
  type ShownCode, wasRefused,
} from "@/features/workforce/utils/attendanceSession";
import { clock } from "@/features/workforce/utils/workText";
import { isApiError } from "@/services/errors";
import { keepScreenAwake } from "@/services/zaloService";
import { useAction } from "@/hooks/useAction";
import { errorText } from "@/utils/errorText";
import "@/features/workforce/styles/workforce.scss";

/**
 * Màn hình toàn màn của phiên điểm danh (người phụ trách hoặc Chủ HTX): mã QR to đổi mỗi 30 giây có vòng đếm ngược, thời gian còn của phiên với
 * "Gia hạn" và "Đóng phiên", rồi danh sách người đã quét, lần bị từ chối và người chưa quét (ghi tay được). Hỏi máy chủ mỗi vài giây, và giữ màn hình sáng khi Zalo cho phép.
 * "Quay lại" chỉ ẩn màn này: phiên vẫn mở tới hết giờ, mở lại mã thì vào thẳng phiên đang mở.
 */
export function AttendanceSessionScreen({ plan, action, initial, onPlan, onRefresh, onClose }: {
  plan: WorkDayPlan;
  action: PlanAttendanceAction;
  initial: AttendanceSessionLive;
  onPlan: (plan: WorkDayPlan) => void;
  onRefresh: () => Promise<void>;
  onClose: () => void;
}) {
  const { openSnackbar } = useSnackbar();
  const { busy, run } = useAction();
  const manual = useManualRecord(plan, onPlan);
  const [live, setLive] = useState(initial);
  const [liveAt, setLiveAt] = useState(Date.now);
  const [shown, setShown] = useState<ShownCode | null>(null);
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState("");
  const [closing, setClosing] = useState(false);
  const building = useRef(false);
  const polling = useRef(false);
  const lastScanned = useRef(initial.session.scannedCount);
  // Cha tạo lại `onRefresh` mỗi lần vẽ; giữ bản mới nhất trong ref để vòng hỏi không bị đặt lại theo.
  const refreshRef = useRef(onRefresh);
  refreshRef.current = onRefresh;
  const checkIn = action === "CheckIn";
  const { session } = live;

  const poll = useCallback(async () => {
    if (polling.current) return;
    polling.current = true;
    try {
      const next = await currentAttendanceSession(plan.id, action);
      setLive(next);
      setLiveAt(Date.now());
      setError("");
      // Có người mới quét: tải lại kế hoạch để "Chưa quét" và giờ của từng người đúng.
      if (next.session.scannedCount !== lastScanned.current) { lastScanned.current = next.session.scannedCount; void refreshRef.current(); }
    } catch (e) {
      setError(isApiError(e) && e.status === 404 ? "Phiên này không còn nữa. Quay lại rồi mở mã mới." : errorText(e));
    } finally { polling.current = false; }
  }, [plan.id, action]);

  useEffect(() => {
    void keepScreenAwake(true);
    return () => { void keepScreenAwake(false); };
  }, []);
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    const refresh = window.setInterval(() => void poll(), POLL_MS);
    return () => { clearInterval(tick); clearInterval(refresh); };
  }, [poll]);

  // Mã mới nhất của lần hỏi gần nhất thay mã đang hiện khi mã đó sắp hết hạn; giữa chừng mã trên màn hình không đổi để người đang quét không bị lỡ.
  const next = live.code;
  useEffect(() => {
    if (!next || building.current || !shouldReplaceCode(shown, now) || shown?.code === next.code) return;
    building.current = true;
    const lifetimeMs = next.lifetimeSeconds * 1000;
    const until = liveAt + lifetimeMs;
    import("qrcode")
      .then((QRCode) => QRCode.toDataURL(next.code, { width: 480, margin: 2 }))
      .then((image) => setShown({ image, code: next.code, until, lifetimeMs }), () => setError("Chưa vẽ được mã QR. Bấm Thử lại."))
      .finally(() => { building.current = false; });
  }, [next, liveAt, shown, now]);

  const state = sessionState(session, now);
  const left = sessionRemainingMs(session, now);
  const codeFresh = state === "open" && shown && shown.until > now ? shown : null;
  const pending = pendingMembers(plan, live.scanned, action);
  // Người bị từ chối nằm ở mục "Bị từ chối" (có nút Ghi tay hỏi lý do); mục "Chưa quét" chỉ còn người chưa thử quét.
  const waiting = pending.filter((m) => !wasRefused(live.refused, m.employeeId));

  const extend = async () => {
    const extended = await run(() => extendAttendanceSession(plan.id, session.id), "Đã gia hạn phiên.");
    if (extended) { setLive({ ...live, session: extended }); void poll(); }
  };
  const close = async () => {
    const done = await run(() => closeAttendanceSession(plan.id, session.id));
    setClosing(false);
    if (!done) return;
    openSnackbar({ text: "Đã đóng phiên. Các mã cũ không còn dùng được.", type: "success", duration: 4000 });
    void refreshRef.current();
    onClose();
  };

  return <div className="session-screen" role="dialog" aria-modal="true" aria-label={checkIn ? "Mã QR vào ca" : "Mã QR ra ca"}>
    <div className="session-screen__bar">
      <button type="button" className="session-screen__back" onClick={onClose}>← Quay lại</button>
      <h2 className="session-screen__title">{checkIn ? "Mã vào ca" : "Mã ra ca"} · {plan.code}</h2>
    </div>
    <div className="session-screen__body">
      {state === "open"
        ? <div className="session-screen__code">
          <CountdownRing fraction={codeFresh ? ringFraction(codeFresh.until, codeFresh.lifetimeMs, now) : 0} warn={!!codeFresh && codeFresh.until - now < 8000}>
            {codeFresh ? <img src={codeFresh.image} alt={checkIn ? "Mã QR vào ca" : "Mã QR ra ca"} /> : <p role="status">Đang lấy mã...</p>}
          </CountdownRing>
          {codeFresh && <p className="form__hint" role="status">Mã đổi sau {Math.max(0, Math.ceil((codeFresh.until - now) / 1000))} giây</p>}
        </div>
        : <div className="card form" role="status">
          <Badge text={state === "closed" ? "Phiên đã đóng" : "Phiên đã hết giờ"} tone="warning" />
          <p>{state === "closed" ? "Các mã cũ không còn dùng được." : "Mã đã dừng. Bấm Gia hạn để mở tiếp, hoặc Đóng phiên."}</p>
        </div>}
      <div className="session-screen__time" role="timer" aria-live="off">
        <p className="block__title">Phiên còn {countdownText(left)}</p>
        <p className="form__hint">{session.locationSource === "Zalo" ? `Điểm điểm danh là vị trí của ${session.openedBy ?? "người mở phiên"}; quét trong khoảng ${session.radiusMeters} m.` : session.requireLocation ? "Phiên mở từ trình duyệt: vị trí kém tin cậy hơn." : "HTX không bắt buộc kiểm tra vị trí."}</p>
      </div>
      <FormError text={error} />
      {state !== "closed" && <div className="action-row">
        <Button size="large" variant="secondary" disabled={busy || !canExtendSession(session)} onClick={() => void extend()}>{canExtendSession(session) ? "Gia hạn" : "Đã đủ 4 giờ"}</Button>
        <Button size="large" type="danger" disabled={busy} onClick={() => setClosing(true)}>Đóng phiên</Button>
      </div>}

      <h3 className="block__title" role="status">{scannedText(session)}</h3>
      {live.scanned.length ? <ul className="session-list">{live.scanned.map((s) => <li key={s.scanAttemptId} className="session-list__row">
        <span className="session-list__name">{s.name}</span>
        <span className="session-list__meta">{clock(s.at)} · cách {distanceText(s.distanceMeters)}</span>
      </li>)}</ul> : <p className="form__hint">Chưa có ai quét.</p>}

      {live.refused.length > 0 && <>
        <h3 className="block__title">Bị từ chối ({live.refused.length})</h3>
        <ul className="session-list">{live.refused.map((r, i) => {
          // Mỗi người chỉ một nút Ghi tay, ở lần bị từ chối mới nhất.
          const member = live.refused.findIndex((x) => x.employeeId === r.employeeId) === i ? pending.find((m) => m.employeeId === r.employeeId) : undefined;
          return <li key={r.scanAttemptId} className="session-list__row session-list__row--refused">
            <span className="session-list__name">{r.name}</span>
            <span className="session-list__meta">{refusedReasonText(r)} · {clock(r.at)}{r.distanceMeters !== null ? ` · cách ${distanceText(r.distanceMeters)}` : ""}</span>
            {r.phoneNumber && <span className="session-list__meta">{r.phoneNumber}</span>}
            {member && <Button size="medium" variant="secondary" disabled={manual.busy} onClick={() => manual.open(member, !checkIn, true)}>Ghi tay</Button>}
          </li>;
        })}</ul>
      </>}

      {waiting.length > 0 && <>
        <h3 className="block__title">Chưa quét ({waiting.length})</h3>
        <ul className="session-list">{waiting.map((m) => <li key={m.id} className="session-list__row">
          <span className="session-list__name">{m.name}</span>
          <Button size="medium" variant="secondary" disabled={manual.busy} onClick={() => manual.open(m, !checkIn)}>Ghi tay</Button>
        </li>)}</ul>
        <p className="form__hint">Ghi tay khi người này có mặt mà không quét được. Người đã bị từ chối khi quét thì phải nhập lý do.</p>
      </>}
      <p className="form__hint">Bấm Quay lại không đóng phiên: mã vẫn dùng được tới hết giờ.</p>
    </div>

    <ConfirmSheet visible={closing} busy={busy} danger title="Đóng phiên?" confirmText="Đóng phiên"
      message={<p>Đóng phiên {checkIn ? "vào ca" : "ra ca"} của {plan.code}: mã đang hiện không quét được nữa. Ai chưa quét thì bạn ghi tay, hoặc mở phiên mới.</p>}
      onClose={() => { if (!busy) setClosing(false); }} onConfirm={() => void close()} />
    <AttendanceMarkSheet mark={manual.mark} busy={manual.busy} error={manual.error} reasonRequired={manual.reasonRequired} reason={manual.reason}
      onReason={manual.setReason} onRecord={() => void manual.record()} onClose={manual.close} />
  </div>;
}
