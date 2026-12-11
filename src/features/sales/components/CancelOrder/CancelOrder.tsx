import type { SalesOrderView } from "@/features/sales/models/SalesOrder";
import { useState } from "react";
import { Button } from "zmp-ui";

import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { cancelSalesOrder } from "@/features/sales/services/salesOrderService";
import { cancelOrderNotes } from "@/features/sales/utils/salesOrderText";
import { useAction } from "@/hooks/useAction";

/**
 * Nút hủy đơn, hiện khi máy chủ cho phép (`allowedActions` có "Cancel": Chủ HTX, đơn còn mở, chưa có hóa đơn). Đơn không bị xóa mà chuyển sang "Đã hủy" kèm lý do.
 * `onFailed`: người khác có thể vừa sửa đơn, trang tải lại để lần bấm sau gửi đúng phiên bản.
 */
export default function CancelOrder({ order, onCancelled, onFailed }: { order: SalesOrderView; onCancelled: (order: SalesOrderView) => void; onFailed: () => void }) {
  const { busy, run } = useAction();
  const [open, setOpen] = useState(false);

  const cancel = async (reason: string) => {
    const closed = await run(() => cancelSalesOrder(order, reason), `Đã hủy đơn ${order.code}`);
    if (closed) onCancelled(closed.order);
    else onFailed();
    return !!closed;
  };

  // Hủy xong nút biến mất nhưng sheet vẫn còn trong cây, để sheet tự đóng hết hiệu ứng.
  return (
    <>
      {order.allowedActions.includes("Cancel") && (
        <div className="button-stack">
          <Button fullWidth size="large" variant="secondary" type="danger" disabled={busy} onClick={() => setOpen(true)}>Hủy đơn hàng</Button>
        </div>
      )}
      <ReasonSheet visible={open} title={`Hủy đơn ${order.code}`} intro={cancelOrderNotes(order)} confirmText="Hủy đơn hàng" required danger busy={busy}
        onClose={() => setOpen(false)} onConfirm={cancel} />
    </>
  );
}
