import type { AttendanceRequestDraft } from "@/features/workforce/models/AttendanceSession";
import { useEffect, useState } from "react";
import { Button, Input, Sheet } from "zmp-ui";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { submitAttendanceRequest } from "@/features/workforce/services/workDayPlanService";
import { distanceText } from "@/features/workforce/utils/attendanceSession";
import { reasonFinished, requestErrorText } from "@/features/workforce/utils/attendanceScanText";
import { REQUEST_TYPE_TEXT } from "@/features/workforce/utils/workText";
import { date } from "@/utils/format";
import { newOperationId } from "@/utils/operationId";
import "@/features/workforce/styles/workforce.scss";

/**
 * "Gửi yêu cầu chấm công" sau một lần quét bị từ chối: biểu mẫu quên giờ vào hoặc ra điền sẵn từ `draft` (kế hoạch, ngày, giờ quét, khoảng cách) và gửi kèm
 * `scanAttemptId` để người duyệt thấy bằng chứng lần quét. Nhân viên viết tiếp lý do sau câu máy chủ gợi ý; chưa viết thêm thì chưa gửi được.
 * Đóng rồi mở lại là bắt đầu lại từ câu gợi ý với mã thao tác mới.
 */
export function ScanRequestSheet({ draft, visible, onClose, onSent }: { draft: AttendanceRequestDraft; visible: boolean; onClose: () => void; onSent: () => void }) {
  const [reason, setReason] = useState(draft.reasonPlaceholder);
  const [operationId, setOperationId] = useState(newOperationId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setReason(draft.reasonPlaceholder);
    setOperationId(newOperationId());
    setError("");
  }, [visible, draft]);

  const send = async () => {
    if (busy) return;
    if (!reasonFinished(draft, reason)) { setError("Viết tiếp lý do sau câu có sẵn: bạn đang ở đâu, vì sao không chấm công được."); return; }
    setBusy(true);
    setError("");
    try {
      await submitAttendanceRequest({ type: draft.type, day: draft.day, requestedTime: draft.requestedTime.slice(0, 5), reason: reason.trim(), clientOperationId: operationId, ...(draft.scanAttemptId ? { scanAttemptId: draft.scanAttemptId } : {}) });
      onSent();
    } catch (e) {
      setError(requestErrorText(e));
    } finally { setBusy(false); }
  };

  return <Sheet visible={visible} onClose={() => { if (!busy) onClose(); }} autoHeight mask handler swipeToClose={!busy} maskClosable={!busy} title="Gửi yêu cầu chấm công">
    <div className="sheet-form form workforce-sheet">
      <p className="form__hint">{draft.scanAttemptId
        ? "Giờ chưa được ghi. Người phụ trách hoặc Chủ HTX sẽ xem yêu cầu này cùng thông tin lần quét rồi duyệt hoặc từ chối."
        : "Giờ chưa được ghi. Yêu cầu này không kèm thông tin lần quét vì Zalo chưa trả lời; người duyệt sẽ dựa vào lý do bạn viết."}</p>
      <Facts items={[
        ["Loại", REQUEST_TYPE_TEXT[draft.type]],
        ["Kế hoạch", draft.planCode || null],
        ["Ngày", date(draft.day)],
        ["Giờ quét", draft.requestedTime.slice(0, 5)],
        ["Khoảng cách", draft.distanceMeters === null || draft.distanceMeters === undefined ? null : `cách nơi điểm danh ${distanceText(draft.distanceMeters)}`],
      ]} />
      <Input.TextArea label="Lý do (viết tiếp câu có sẵn)" maxLength={500} value={reason} disabled={busy} onChange={(e) => setReason(e.target.value)} />
      <FormError text={error} />
      <div className="sheet-actions">
        <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void send()}>Gửi yêu cầu</Button>
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onClose}>Không, quay lại</Button>
      </div>
    </div>
  </Sheet>;
}
