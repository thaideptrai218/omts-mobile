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
  canExtendSession, clampPollMs, codeDeadline, countdownText, distanceLabel, pendingMembers, POLL_MS, ringFraction, scannedText, serverOffsetMs, sessionRemainingMs, sessionState,
  shouldApplyPoll, shouldReplaceCode, type ShownCode, wasRefused,
} from "@/features/workforce/utils/attendanceSession";
import { clock } from "@/features/workforce/utils/workText";
import { useAction } from "@/hooks/useAction";
import { useBackToClose } from "@/hooks/useBackToClose";
import { isApiError } from "@/services/errors";
import { keepScreenAwake, onAppResumed } from "@/services/zaloService";
import { errorText } from "@/utils/errorText";
import "@/features/workforce/styles/workforce.scss";

/**
 * Màn hình toàn màn của phiên điểm danh (người phụ trách hoặc Chủ HTX): mã QR to đổi mỗi 30 giây có vòng đếm ngược, thời gian còn của phiên với
 * "Gia hạn" và "Đóng phiên", rồi danh sách người đã quét, lần bị từ chối và người chưa quét (ghi tay được). Hỏi máy chủ mỗi vài giây (tạm dừng khi màn
 * không hiện, hỏi ngay khi hiện lại), và giữ màn hình sáng khi Zalo cho phép. Mở hay đóng do máy chủ quyết định (`isOpen`, có mã); giờ máy chỉ để đếm ngược,
 * đã bù chênh lệch với đồng hồ máy chủ. Máy chủ không còn phiên (đã đóng ở nơi khác, 404) thì màn chuyển sang "Phiên đã đóng" và dừng hỏi.
 * "Quay lại" và nút Back chỉ ẩn màn này: phiên vẫn mở tới hết giờ, mở lại mã thì vào thẳng phiên đang mở.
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
  useBackToClose(onClose);
  const [live, setLive] = useState(initial);
  const [liveAt, setLiveAt] = useState(Date.now);
  const [offsetMs, setOffsetMs] = useState(() => serverOffsetMs(initial.code, Date.now()));
  const [shown, setShown] = useState<ShownCode | null>(null);
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState("");
  const [qrFailed, setQrFailed] = useState(false);
  // Máy chủ không còn phiên này (đã đóng ở nơi khác).
  const [gone, setGone] = useState(false);
  const [closing, setClosing] = useState(false);
  const building = useRef(false);
  // Lần hỏi mới nhất thắng; gia hạn hay đóng đang chạy làm các lần hỏi bắt đầu trước đó mất hiệu lực (epoch đổi).
  const pollId = useRef(0);
  const epoch = useRef(0);
  const lastScanned = useRef(initial.session.scannedCount);
  // Cha tạo lại `onRefresh` mỗi lần vẽ; giữ bản mới nhất trong ref để vòng hỏi không bị đặt lại theo.
  const refreshRef = useRef(onRefresh);
  refreshRef.current = onRefresh;
  const checkIn = action === "CheckIn";
  const { session } = live;
  const state = sessionState(session, live.code !== null, gone);
  const stopped = state === "closed";

  const poll = useCallback(async () => {
    const id = ++pollId.current;
    const epochAtStart = epoch.current;
    const stale = () => !shouldApplyPoll({ pollId: id, latestPollId: pollId.current, epochAtStart, epochNow: epoch.current });
    try {
      const next = await currentAttendanceSession(plan.id, action);
      if (stale()) return;
      const at = Date.now();
      setLive(next);
      setLiveAt(at);
      if (next.code) setOffsetMs(serverOffsetMs(next.code, at));
      setError("");
      // Có người mới quét: tải lại kế hoạch để "Chưa quét" và giờ của từng người đúng.
      if (next.session.scannedCount !== lastScanned.current) { lastScanned.current = next.session.scannedCount; void refreshRef.current(); }
    } catch (e) {
      if (stale()) return;
      if (isApiError(e) && e.status === 404) { setGone(true); setShown(null); void refreshRef.current(); }
      else setError(errorText(e));
    }
  }, [plan.id, action]);

  useEffect(() => {
    void keepScreenAwake(true);
    return () => { void keepScreenAwake(false); };
  }, []);
  // Đếm giờ và hỏi phiên; dừng hẳn khi phiên đã đóng. Màn không hiện (Zalo ra nền, khóa máy) thì không hỏi, hiện lại thì hỏi ngay.
  useEffect(() => {
    if (stopped) return;
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    const refresh = window.setInterval(() => { if (!document.hidden) void poll(); }, clampPollMs(POLL_MS));
    const visible = () => { if (!document.hidden) { setNow(Date.now()); void poll(); } };
    document.addEventListener("visibilitychange", visible);
    const offResume = onAppResumed(visible);
    return () => { clearInterval(tick); clearInterval(refresh); document.removeEventListener("visibilitychange", visible); offResume(); };
  }, [poll, stopped]);

  // Mã mới nhất của lần hỏi gần nhất thay mã đang hiện khi mã đó sắp hết hạn; giữa chừng mã trên màn hình không đổi để người đang quét không bị lỡ.
  const next = live.code;
  useEffect(() => {
    if (stopped || !next || building.current || !shouldReplaceCode(shown, now) || shown?.code === next.code) return;
    building.current = true;
    const lifetimeMs = next.lifetimeSeconds * 1000;
    const until = codeDeadline(next, offsetMs, liveAt);
    import("qrcode")
      .then((QRCode) => QRCode.toDataURL(next.code, { width: 480, margin: 2 }))
      .then((image) => { setShown({ image, code: next.code, until, lifetimeMs }); setQrFailed(false); }, () => setQrFailed(true))
      .finally(() => { building.current = false; });
  }, [next, liveAt, offsetMs, shown, now, stopped]);
  // Phiên đã đóng hoặc hết giờ: bỏ mã trên màn hình để không ai quét nhầm mã cũ.
  useEffect(() => { if (state !== "open") setShown(null); }, [state]);

  const left = sessionRemainingMs(session, now, offsetMs);
  // Mã chỉ hiện khi còn hạn và phiên còn giờ theo máy chủ. Hỏi lỗi mà mã hay phiên đã quá hạn thì thôi hiện, chờ mã mới: quét mã cũ bị ghi một lần từ chối.
  const codeFresh = state === "open" && left > 0 && shown && shown.until > now ? shown : null;
  const pending = pendingMembers(plan, live.scanned, action);
  // Người bị từ chối nằm ở mục "Bị từ chối" (có nút Ghi tay hỏi lý do); mục "Chưa quét" chỉ còn người chưa thử quét.
  const waiting = pending.filter((m) => !wasRefused(live.refused, m.employeeId));
  const extendable = !stopped && canExtendSession(session);

  const extend = async () => {
    epoch.current++;
    const extended = await run(() => extendAttendanceSession(plan.id, session.id), "Đã gia hạn phiên.");
    epoch.current++;
    // Giữ danh sách của lần hỏi mới hơn (nếu có); chỉ thay phiên bằng bản máy chủ vừa trả, rồi hỏi lại ngay để lấy mã và giờ mới.
    if (extended) setLive((prev) => ({ ...prev, session: { ...prev.session, ...extended } }));
    void poll();
  };
  const close = async () => {
    epoch.current++;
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
            {codeFresh ? <img src={codeFresh.image} alt={checkIn ? "Mã QR vào ca" : "Mã QR ra ca"} /> : <p role="status">{qrFailed ? "Chưa vẽ được mã QR, đang thử lại…" : "Đang lấy mã mới…"}</p>}
          </CountdownRing>
          {codeFresh && <p className="form__hint" role="status">Mã đổi sau {Math.max(0, Math.ceil((codeFresh.until - now) / 1000))} giây</p>}
        </div>
        : <div className="card form" role="status">
          <Badge text={state === "closed" ? "Phiên đã đóng" : "Phiên đã hết giờ"} tone="warning" />
          <p>{state === "closed" ? "Các mã cũ không còn dùng được. Quay lại và mở mã mới nếu còn cần." : "Mã đã dừng. Bấm Gia hạn để mở tiếp, hoặc Đóng phiên rồi mở mã lần nữa để mở phiên mới."}</p>
        </div>}
      {!stopped && <div className="session-screen__time" role="timer" aria-live="off">
        <p className="block__title">Phiên còn {countdownText(left)}</p>
        <p className="form__hint">{session.locationSource === "Zalo" ? `Nơi điểm danh là vị trí của ${session.openedBy ?? "người mở phiên"}; quét trong khoảng ${session.allowedMeters ?? session.radiusMeters} m.` : session.requireLocation ? "Phiên mở từ trình duyệt: vị trí kém tin cậy hơn." : "HTX không bắt buộc kiểm tra vị trí."}</p>
      </div>}
      <FormError text={error} />
      {!stopped && <div className="action-row">
        <Button size="large" variant="secondary" disabled={busy || !extendable} onClick={() => void extend()}>{extendable ? "Gia hạn" : "Đã đủ 4 giờ"}</Button>
        <Button size="large" type="danger" disabled={busy} onClick={() => setClosing(true)}>Đóng phiên</Button>
      </div>}

      <h3 className="block__title" role="status">{scannedText(session)}</h3>
      {live.scanned.length ? <ul className="session-list">{live.scanned.map((s) => <li key={s.scanAttemptId} className="session-list__row">
        <span className="session-list__name">{s.name}</span>
        <span className="session-list__meta">{clock(s.at)} · {distanceLabel(s.distanceMeters)}</span>
      </li>)}</ul> : <p className="form__hint">Chưa có ai quét.</p>}

      {live.refused.length > 0 && <>
        <h3 className="block__title">Bị từ chối ({live.refused.length})</h3>
        <ul className="session-list">{live.refused.map((r, i) => {
          // Mỗi người chỉ một nút Ghi tay, ở lần bị từ chối mới nhất.
          const member = live.refused.findIndex((x) => x.employeeId === r.employeeId) === i ? pending.find((m) => m.employeeId === r.employeeId) : undefined;
          return <li key={r.scanAttemptId} className="session-list__row session-list__row--refused">
            <span className="session-list__name">{r.name}</span>
            <span className="session-list__meta">{refusedReasonText(r)} · {clock(r.at)} · {distanceLabel(r.distanceMeters)}</span>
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
      {!stopped && <p className="form__hint">Bấm Quay lại không đóng phiên: mã vẫn dùng được tới hết giờ.</p>}
    </div>

    <ConfirmSheet visible={closing} busy={busy} danger title="Đóng phiên?" confirmText="Đóng phiên"
      message={<p>Đóng phiên {checkIn ? "vào ca" : "ra ca"} của {plan.code}: mã đang hiện không quét được nữa. Ai chưa quét thì bạn ghi tay, hoặc mở phiên mới.</p>}
      onClose={() => { if (!busy) setClosing(false); }} onConfirm={() => void close()} />
    <AttendanceMarkSheet mark={manual.mark} busy={manual.busy} error={manual.error} reasonRequired={manual.reasonRequired} reason={manual.reason}
      onReason={manual.setReason} onRecord={() => void manual.record()} onClose={manual.close} />
  </div>;
}
