import type { PlanAttendanceAction, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Sheet } from "zmp-ui";
import FormError from "@/components/FormError/FormError";
import { planAttendanceCode } from "@/features/workforce/services/workDayPlanService";
import { isConfirmed } from "@/features/workforce/utils/workPlanText";
import { errorText } from "@/utils/errorText";
import "@/features/workforce/styles/workforce.scss";

/** Xin mã mới sớm hơn hạn vài giây, để người quét không cầm mã vừa hết hạn. */
const EARLY_MS = 3000;
/** Trong lúc mã đang hiện, tải lại kế hoạch mỗi chừng này để thấy ai đã quét. */
const REFRESH_MS = 5000;

/**
 * Mã QR điểm danh của kế hoạch (quyết định 29/11/2026): người phụ trách chọn mã vào ca hoặc mã ra ca, đưa màn hình cho người trong kế hoạch quét bằng nút
 * Quét mã. Mã tự đổi (backend cấp mã sống 30 giây); hạn tính theo `lifetimeSeconds` từ lúc nhận, không theo đồng hồ máy. Đóng sheet thì dừng xin mã.
 */
export function PlanAttendanceCode({ plan, action, onClose, onRefresh, onNotLocked }: {
  plan: WorkDayPlan; action: PlanAttendanceAction | null; onClose: () => void; onRefresh: () => Promise<void>;
  /** Máy chủ từ chối mã vì lịch chưa chốt: trả true khi màn chứa đã xử lý (mở hộp chốt lịch) nên sheet này không hiện lỗi. */
  onNotLocked: (error: unknown) => boolean;
}) {
  const [qr, setQr] = useState<{ image: string; until: number } | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now);
  const fetching = useRef(false);
  // Qua ref để `load` không đổi mỗi lần màn chứa vẽ lại (đổi thì vòng xin mã chạy lại).
  const notLocked = useRef(onNotLocked);
  notLocked.current = onNotLocked;
  const visible = action !== null;
  const checkIn = action === "CheckIn";

  const load = useCallback(async () => {
    if (!action || fetching.current) return;
    fetching.current = true;
    try {
      const code = await planAttendanceCode(plan.id, action);
      const QRCode = await import("qrcode");
      setQr({ image: await QRCode.toDataURL(code.code, { width: 360, margin: 4 }), until: Date.now() + code.lifetimeSeconds * 1000 });
      setError("");
    } catch (e) { setQr(null); if (!notLocked.current(e)) setError(errorText(e)); } finally { fetching.current = false; }
  }, [plan.id, action]);

  useEffect(() => { setQr(null); setError(""); }, [action]);
  useEffect(() => {
    if (!visible) return;
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    const refresh = window.setInterval(() => void onRefresh(), REFRESH_MS);
    return () => { clearInterval(tick); clearInterval(refresh); };
  }, [visible, onRefresh]);
  // Chưa có mã, hoặc mã sắp hết hạn: xin mã tiếp theo. Lỗi thì dừng, bấm "Thử lại" để xin lại.
  useEffect(() => { if (visible && !error && (!qr || qr.until - EARLY_MS <= now)) void load(); }, [visible, error, qr, now, load]);

  const crew = (plan.members ?? []).filter(m => isConfirmed(m.state) && m.assignmentId);
  const done = crew.filter(m => (checkIn ? m.checkInAt : m.checkOutAt));
  const waiting = crew.filter(m => !(checkIn ? m.checkInAt : m.checkOutAt));
  return <Sheet visible={visible} onClose={onClose} mask handler title={checkIn ? "Mã QR vào ca" : "Mã QR ra ca"}>
    <div className="sheet-form form workforce-sheet">
      <p className="form__hint">{plan.code}: người trong kế hoạch mở OMTS, bấm nút Quét mã ở giữa thanh dưới rồi quét mã này. Mã tự đổi sau vài chục giây.</p>
      <div className="attendance-qr">{qr && qr.until > now
        ? <><img src={qr.image} alt={checkIn ? "Mã QR vào ca" : "Mã QR ra ca"} /><p>Mã đổi sau {Math.max(0, Math.ceil((qr.until - now) / 1000))} giây</p></>
        : error ? null : <p role="status">Đang lấy mã...</p>}</div>
      <FormError text={error} />
      {error && <Button fullWidth size="large" variant="secondary" onClick={() => { setError(""); setQr(null); }}>Thử lại</Button>}
      <p className="block__title" role="status">{checkIn ? "Đã vào ca" : "Đã ra ca"}: {done.length}/{crew.length} người</p>
      {waiting.length > 0 && <p className="form__hint">Chưa {checkIn ? "vào ca" : "ra ca"}: {waiting.map(m => m.name).join(", ")}. Ai không quét được thì đóng mã này và bấm điểm danh hộ.</p>}
      <div className="sheet-actions"><Button fullWidth size="large" variant="secondary" onClick={onClose}>Đóng mã</Button></div>
    </div>
  </Sheet>;
}
