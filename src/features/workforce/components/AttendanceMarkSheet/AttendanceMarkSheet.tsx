import { Button, Input, Sheet } from "zmp-ui";
import FormError from "@/components/FormError/FormError";

/** Người được ghi giờ vào hoặc ra ca. `checkedIn`: đã có giờ vào (ra ca khi chưa có giờ vào thì ngày chưa tính công). */
export type AttendanceMark = { name: string; detail: string; out: boolean; checkedIn: boolean };

/**
 * Xác nhận điểm danh hộ, vào ca hoặc ra ca của một người (LABOR-04.0, 04.1). Không còn quét mã QR cá nhân của nhân viên (quyết định 29/11/2026): nhân viên tự
 * quét mã QR của người phụ trách. Lỗi của lần ghi (kể cả cổng kế hoạch) do màn gọi truyền vào `error`. `reasonRequired`: người này từng bị từ chối khi quét
 * nên phải nhập lý do ghi tay (`reason`, `onReason`).
 */
export function AttendanceMarkSheet({ mark, busy, error, reasonRequired = false, reason = "", onReason, onRecord, onClose }: {
  mark: AttendanceMark | null;
  busy: boolean;
  error: string;
  reasonRequired?: boolean;
  reason?: string;
  onReason?: (value: string) => void;
  onRecord: () => void;
  onClose: () => void;
}) {
  const close = () => { if (!busy) onClose(); };
  return <Sheet visible={mark !== null} onClose={close} autoHeight mask handler title={mark?.out ? "Điểm danh hộ: ra ca" : "Điểm danh hộ: vào ca"}>
    <div className="sheet-form form workforce-sheet">
      <p className="block__title">{mark?.name}</p>
      <p>{mark?.detail}</p>
      <p className="form__hint">Giờ ghi theo giờ máy chủ lúc bấm xác nhận. Chỉ điểm danh hộ khi người này có mặt mà không quét được mã.</p>
      {mark?.out && !mark.checkedIn && <p className="form__hint">Chưa có giờ vào. Giờ ra vẫn được lưu nhưng ngày này chưa tính công cho tới khi Chủ HTX sửa giờ vào hoặc duyệt yêu cầu của nhân viên.</p>}
      {reasonRequired && <Input.TextArea label="Lý do ghi tay (bắt buộc)" maxLength={500} value={reason} disabled={busy} onChange={(e) => onReason?.(e.target.value)} />}
      <FormError text={error} />
      <div className="sheet-actions">
        <Button size="large" fullWidth disabled={busy} loading={busy} onClick={onRecord}>Xác nhận điểm danh hộ</Button>
        <Button size="large" fullWidth variant="secondary" disabled={busy} onClick={close}>Không, quay lại</Button>
      </div>
    </div>
  </Sheet>;
}
