import type { SalesOrderView } from "@/features/sales/models/SalesOrder";
import { useState } from "react";
import { Button, useNavigate } from "zmp-ui";

import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { INVOICE_STATUS } from "@/features/sales/services/invoiceService";
import { finishSalesOrder } from "@/features/sales/services/salesOrderService";
import { useAction } from "@/hooks/useAction";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { money } from "@/utils/format";

/**
 * Các nút của đơn, theo việc máy chủ cho phép (`allowedActions`): lập hóa đơn (một đơn chỉ có một hóa đơn chưa hủy), sửa đơn còn mở, kết thúc đơn đang giao dù chưa giao đủ.
 * `onFailed`: người khác có thể vừa sửa đơn, trang tải lại để lần bấm sau gửi đúng phiên bản.
 */
export default function OrderActions({ order, onChanged, onFailed }: { order: SalesOrderView; onChanged: (order: SalesOrderView) => void; onFailed: () => void }) {
  const navigate = useNavigate();
  const may = useBusinessPermission();
  const { busy, run } = useAction();
  const [finishing, setFinishing] = useState(false);
  const can = (action: string) => order.allowedActions.includes(action);
  const invoiced = order.invoices.some((invoice) => invoice.statusId !== INVOICE_STATUS.cancelled);
  const canInvoice = can("Process") && !invoiced && may("SALES_INVOICES", "Create");

  const finish = async () => {
    const closed = await run(() => finishSalesOrder(order), `Đã kết thúc đơn ${order.code}`);
    setFinishing(false);
    if (closed) onChanged(closed.order);
    else onFailed();
  };

  return (
    <>
      {(canInvoice || can("Edit") || can("Finish")) && (
        <div className="button-stack">
          {canInvoice && <Button fullWidth size="large" onClick={() => navigate(`/manage/sales-orders/${order.id}/invoice`)}>Lập hóa đơn</Button>}
          {can("Edit") && <Button fullWidth size="large" variant="secondary" onClick={() => navigate(`/manage/sales-orders/${order.id}/edit`)}>Sửa đơn</Button>}
          {can("Finish") && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setFinishing(true)}>Kết thúc đơn</Button>}
        </div>
      )}
      <ConfirmSheet visible={finishing} busy={busy} title={`Kết thúc đơn ${order.code}?`} confirmText="Kết thúc đơn" cancelText="Chưa"
        message={`Đơn chuyển sang Hoàn thành, không giao tiếp được nữa.${order.advanceLeft > 0 ? ` Tiền ứng còn lại ${money(order.advanceLeft)} được giữ lại cho khách.` : ""}`}
        onClose={() => { if (!busy) setFinishing(false); }} onConfirm={() => void finish()} />
    </>
  );
}
