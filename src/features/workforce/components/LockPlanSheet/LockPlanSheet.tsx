import type { PlanLockRequest } from "@/features/workforce/utils/workPlanText";
import { useEffect, useState } from "react";
import { Button, Sheet } from "zmp-ui";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { getWorkDayPlan, lockWorkDayPlan } from "@/features/workforce/services/workDayPlanService";
import { shortfallOf } from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";
import { isApiError } from "@/services/errors";

/**
 * Hỏi chốt người ngay (máy chủ gọi là chốt lịch) từ màn ghi nhận khi máy chủ từ chối vì kế hoạch chưa chốt (PLAN_NOT_LOCKED). Hiện câu của máy chủ; bấm
 * "Chốt người ngay" thì tải kế hoạch (lấy phiên bản mới) rồi chốt. Kế hoạch còn thiếu người thì máy chủ trả CONFIRM_SHORT: sheet
 * hỏi lại "Còn thiếu n người, vẫn chốt?" rồi gửi với `confirmShort`. Chốt xong gọi `onLocked`; màn ghi nhận giữ nguyên phiếu đã nhập để
 * người dùng bấm lưu lại.
 *
 * Người không chốt được (`canLock` false, hoặc máy chủ trả 403 khi tải hay chốt kế hoạch) không được mời chốt: sheet chỉ nhờ người phụ trách
 * (`askText`) và có nút Đóng.
 */
export function LockPlanSheet({ request, canLock, askText, onClose, onLocked }: {
  request: PlanLockRequest | null;
  canLock: boolean;
  askText: string;
  onClose: () => void;
  onLocked: (planCode: string) => void;
}) {
  const { busy, run } = useAction();
  // Số người còn thiếu khi máy chủ hỏi lại; null là chưa hỏi.
  const [missing, setMissing] = useState<number | null>(null);
  // Máy chủ báo bạn không có quyền chốt người của kế hoạch này.
  const [denied, setDenied] = useState(false);
  // Đóng sheet (hoặc đổi kế hoạch) thì quên câu hỏi thiếu người và lần bị từ chối trước.
  useEffect(() => { setMissing(null); setDenied(false); }, [request]);

  const lock = async () => {
    if (!request) return;
    const confirmShort = missing !== null;
    const locked = await run(async () => {
      try {
        const plan = await getWorkDayPlan(request.planId);
        return await lockWorkDayPlan(plan, confirmShort);
      } catch (e) {
        if (isApiError(e) && e.status === 403) { setDenied(true); return null; }
        const short = shortfallOf(e);
        if (confirmShort || short === null) throw e;
        setMissing(short);
        return null;
      }
    });
    if (!locked) return;
    setMissing(null);
    onLocked(locked.code);
  };

  if (!canLock || denied) {
    return <Sheet visible={request !== null} onClose={onClose} autoHeight mask handler swipeToClose maskClosable title="Chưa chốt người">
      <div className="sheet-form form">
        <div className="form__intro"><p>{request?.sentence} {askText}</p></div>
        <div className="sheet-actions">
          <Button fullWidth size="large" variant="secondary" onClick={onClose}>Đóng</Button>
        </div>
      </div>
    </Sheet>;
  }

  return <ConfirmSheet visible={request !== null} busy={busy} title={missing ? "Vẫn chốt người?" : "Chốt người trước"} confirmText={missing ? "Vẫn chốt người" : "Chốt người ngay"}
    message={<p>{request?.sentence}{missing ? ` Còn thiếu ${missing} người, vẫn chốt?` : ""} Chốt người: lời mời chưa trả lời sẽ không thành công và cả đội nhận thông báo. Phiếu bạn đã nhập vẫn còn, chốt xong bấm lưu lại.</p>}
    onClose={() => { if (!busy) onClose(); }} onConfirm={() => void lock()} />;
}
