import type { CancelSalesReturn as CancelRequest, SalesReturnDetail } from "@/features/sales/models/SalesReturn";
import { useRef, useState } from "react";
import { Button, useSnackbar } from "zmp-ui";

import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { cancelSalesReturn } from "@/features/sales/services/salesReturnService";
import { confirmNegativeRemainingRequest, returnNeedsReload, SALES_RETURN_LIMITS } from "@/features/sales/utils/salesReturn";
import { errorText } from "@/utils/errorText";

/** CLAIM-03.3: hủy có lý do. Nếu máy chủ hỏi về tồn âm, chỉ gửi lại phiên bản và lý do ban đầu sau khi Chủ HTX xác nhận. */
export function CancelSalesReturn({ row, onCancelled, onStale }: {
  row: SalesReturnDetail;
  onCancelled: (row: SalesReturnDetail) => void;
  onStale: () => void;
}) {
  const { openSnackbar } = useSnackbar();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState<{ body: CancelRequest; text: string } | null>(null);
  const sending = useRef(false);

  async function send(body: CancelRequest): Promise<boolean> {
    if (sending.current) return false;
    sending.current = true;
    setBusy(true);
    try {
      const cancelled = await cancelSalesReturn(row.id, body);
      setWarning(null);
      onCancelled(cancelled);
      openSnackbar({ text: `Đã hủy phiếu trả hàng ${row.code}.`, type: "success", duration: 4000 });
      return true;
    } catch (err) {
      const followUp = confirmNegativeRemainingRequest(err, body);
      if (followUp) {
        setWarning({ body: followUp, text: errorText(err) });
        return true;
      }
      openSnackbar({ text: errorText(err), type: "error", duration: 6000 });
      if (returnNeedsReload(err)) {
        setWarning(null);
        onStale();
        return true;
      }
      return false;
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      {row.canCancel && <Button fullWidth size="large" variant="secondary" type="danger" disabled={busy || !!warning} onClick={() => setOpen(true)}>Hủy phiếu trả hàng</Button>}
      <ReasonSheet visible={open} title={`Hủy phiếu ${row.code}?`} required danger maxLength={SALES_RETURN_LIMITS.reason} busy={busy}
        intro="Hủy sẽ hoàn lại các thay đổi về tồn kho và công nợ của phiếu. Phiếu chi đi kèm cũng bị hủy. Thao tác này không hoàn tác được."
        confirmText="Hủy phiếu trả hàng" onClose={() => { if (!sending.current) setOpen(false); }}
        onConfirm={(reason) => send({ reason, rowVersion: row.rowVersion })} />
      <ConfirmSheet visible={!!warning} title="Xác nhận số kg còn lại bị âm" message={warning?.text} confirmText="Vẫn hủy phiếu trả hàng"
        danger busy={busy} onClose={() => { if (!sending.current) setWarning(null); }}
        onConfirm={() => { if (warning) void send(warning.body); }} />
    </>
  );
}
