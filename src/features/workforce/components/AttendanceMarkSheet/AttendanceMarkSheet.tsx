import { useState } from "react";
import { Button, Sheet } from "zmp-ui";
import FormError from "@/components/FormError/FormError";
import { scanQr, ScanUnavailable } from "@/services/zaloService";

/** Người được ghi giờ vào hoặc ra ca. `checkedIn`: đã có giờ vào (ra ca khi chưa có giờ vào thì ngày chưa tính công). */
export type AttendanceMark = { name: string; detail: string; out: boolean; checkedIn: boolean };

/**
 * Xác nhận vào ca hoặc ra ca của một người (LABOR-04.0, 04.1): quét mã QR chấm công trên điện thoại của nhân viên, hoặc ghi
 * thủ công. `onRecord` nhận chữ quét được, null khi ghi thủ công; lỗi của lần ghi (kể cả cổng kế hoạch) do màn gọi truyền vào `error`.
 */
export function AttendanceMarkSheet({ mark, busy, error, onRecord, onClose }: {
  mark: AttendanceMark | null;
  busy: boolean;
  error: string;
  onRecord: (qrCode: string | null) => void;
  onClose: () => void;
}) {
  const [scanError, setScanError] = useState("");
  const close = () => { if (!busy) { setScanError(""); onClose(); } };
  const scan = async () => {
    setScanError("");
    let code: string;
    try { code = await scanQr(); } catch (e) {
      setScanError(e instanceof ScanUnavailable && !e.insideZalo ? "Chỉ quét được khi mở trong Zalo. Bạn có thể ghi thủ công." : "Chưa quét được mã. Bấm quét lại hoặc ghi thủ công.");
      return;
    }
    onRecord(code);
  };
  return <Sheet visible={mark !== null} onClose={close} autoHeight mask handler title={mark?.out ? "Xác nhận ra ca" : "Xác nhận vào ca"}>
    <div className="sheet-form form workforce-sheet">
      <p className="block__title">{mark?.name}</p>
      <p>{mark?.detail}</p>
      {mark?.out && !mark.checkedIn && <p className="form__hint">Chưa có giờ vào. Giờ ra vẫn được lưu nhưng ngày này chưa tính công cho tới khi Chủ HTX sửa giờ vào hoặc duyệt yêu cầu của nhân viên.</p>}
      <FormError text={scanError || error} />
      <div className="sheet-actions">
        <Button size="large" fullWidth disabled={busy} loading={busy} onClick={() => void scan()}>Quét mã QR của nhân viên</Button>
        <Button size="large" fullWidth variant="secondary" disabled={busy} onClick={() => onRecord(null)}>Xác nhận ghi thủ công</Button>
        <Button size="large" fullWidth variant="secondary" disabled={busy} onClick={close}>Không, quay lại</Button>
      </div>
    </div>
  </Sheet>;
}
