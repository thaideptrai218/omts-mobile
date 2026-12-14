import type { CancelInvoiceBody, InvoiceCancelQuestion } from "@/features/sales/models/InvoiceEditor";
import type { SalesInvoice } from "@/features/sales/models/SalesInvoice";
import { useState } from "react";
import { Button, Sheet } from "zmp-ui";

import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { CustomerSearch } from "@/features/sales/components/OrderCustomerPicker/OrderCustomerPicker";
import { cancelInvoice } from "@/features/sales/services/invoiceService";
import { INVOICE_LIMITS } from "@/features/sales/utils/invoiceEditor";
import { cancelInvoiceQuestion } from "@/features/sales/utils/invoiceQuestions";
import { useAction } from "@/hooks/useAction";
import { money } from "@/utils/format";

/**
 * Nút hủy hóa đơn (SALE-08), hiện khi máy chủ cho phép (`allowedActions` có "Cancel"). Hóa đơn không bị xóa mà chuyển sang "Đã hủy" kèm lý do. Máy chủ có thể
 * hỏi thêm: HTX sẽ nợ lại khách, hồ sơ người mua lẻ, tiền mặt đang chờ xác nhận đã trả lại chưa.
 */
export function CancelInvoice({ invoice, onCancelled, onFailed }: { invoice: SalesInvoice; onCancelled: (invoice: SalesInvoice) => void; onFailed: () => void }) {
  const { busy, run } = useAction();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState<{ ask: InvoiceCancelQuestion; body: CancelInvoiceBody } | null>(null);

  const send = async (body: CancelInvoiceBody): Promise<boolean> => {
    const done = await run(async () => {
      try {
        return { invoice: (await cancelInvoice(invoice.id, body)).invoice, ask: null };
      } catch (e) {
        const ask = cancelInvoiceQuestion(e);
        if (!ask) throw e;
        return { invoice: null, ask };
      }
    });
    setQuestion(done?.ask ? { ask: done.ask, body } : null);
    if (!done) onFailed();
    if (done?.invoice) onCancelled(done.invoice);
    return !!done;
  };

  const answer = (patch: Partial<CancelInvoiceBody>) => { if (question) void send({ ...question.body, ...patch }); };
  const cash = (givenBack: boolean) => {
    const paymentId = question?.ask.paymentId;
    if (paymentId) answer({ cashGivenBack: [...(question.body.cashGivenBack ?? []), { paymentId, givenBack }] });
  };
  const paid = invoice.debtEffect.covered;
  const ask = question?.ask;

  return (
    <>
      {invoice.allowedActions?.includes("Cancel") && <Button fullWidth size="large" variant="secondary" type="danger" disabled={busy} onClick={() => setOpen(true)}>Hủy hóa đơn</Button>}
      <ReasonSheet visible={open} title={`Hủy hóa đơn ${invoice.code}?`} confirmText="Hủy hóa đơn" required danger busy={busy} maxLength={INVOICE_LIMITS.reason}
        intro={[
          `Hóa đơn ${money(invoice.total)} chuyển sang Đã hủy, không tính vào doanh thu và công nợ nữa. Các lô được mở lại để bán, khách nhận tin báo hủy.`,
          invoice.salesOrder ? `Đơn ${invoice.salesOrder.code} được mở lại nếu đang Hoàn thành.` : "",
          paid > 0 ? `Hóa đơn đã thu ${money(paid)}: HTX sẽ nợ lại khách số tiền này.` : "",
        ].filter(Boolean).join(" ")}
        onClose={() => setOpen(false)} onConfirm={(reason) => send({ reason, rowVersion: invoice.rowVersion })} />
      <Sheet visible={!!ask} onClose={() => { if (!busy) setQuestion(null); }} autoHeight mask handler swipeToClose={!busy} maskClosable={!busy} title={ask?.title ?? ""}>
        <div className="sheet-form form">
          <p className="form__intro">{ask?.text}</p>
          {ask?.field === "customerId" && <CustomerSearch onPick={(customer) => answer({ customerId: customer.id })} />}
          <div className="sheet-actions">
            {ask?.field === "confirmOwedBack" && <Button fullWidth size="large" type="danger" loading={busy} disabled={busy} onClick={() => answer({ confirmOwedBack: true })}>Vẫn hủy hóa đơn</Button>}
            {ask?.field === "cashGivenBack" && <>
              <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => cash(true)}>Đã trả lại khách</Button>
              <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => cash(false)}>Chưa trả lại</Button>
            </>}
            <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setQuestion(null)}>Không, quay lại</Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
