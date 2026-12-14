import type { OrderCustomer } from "@/features/sales/models/SalesOrder";
import type { CreateSalesReturn, SalesReturnOutcome, SalesReturnPreview, SalesReturnRefundMethod, ThrownAwayLotQuestion } from "@/features/sales/models/SalesReturn";
import { useRef, useState } from "react";
import { Button, Input, useNavigate, useParams, useSnackbar } from "zmp-ui";

import { Chips } from "@/components/Chips/Chips";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Section } from "@/components/Section/Section";
import { LotQuestionSheet } from "@/features/sales/components/LotQuestionSheet/LotQuestionSheet";
import { CustomerSearch } from "@/features/sales/components/OrderCustomerPicker/OrderCustomerPicker";
import SalesGate from "@/features/sales/components/SalesGate/SalesGate";
import { SalesReturnLines } from "@/features/sales/components/SalesReturnLines/SalesReturnLines";
import { SalesReturnMoney } from "@/features/sales/components/SalesReturnMoney/SalesReturnMoney";
import { createSalesReturn, salesReturnPreview } from "@/features/sales/services/salesReturnService";
import { returnNeedsReload, SALES_RETURN_LIMITS, salesReturnClaim, salesReturnLines, salesReturnRefund, thrownAwayLotQuestion } from "@/features/sales/utils/salesReturn";
import { useLoad } from "@/hooks/useLoad";
import { isApiError } from "@/services/errors";
import { errorText } from "@/utils/errorText";
import { money } from "@/utils/format";

const REFUND_METHODS: [SalesReturnRefundMethod | "", string][] = [["Cash", "Tiền mặt"], ["OtherTransfer", "Chuyển khoản"]];

/** CLAIM-03: xem trước việc trả toàn bộ hóa đơn, chọn cách xử lý từng dòng rồi lập phiếu. */
export default function SalesReturnFormPage() {
  return <SalesGate mode="return-create"><ReturnFormLoader /></SalesGate>;
}

function ReturnFormLoader() {
  const { id = "" } = useParams();
  const data = useLoad(() => salesReturnPreview(id), [id]);
  const reload = () => { data.setData(null); void data.reload(); };
  return (
    <ManagePage title="Trả hàng bán">
      <Loadable data={data.data} error={data.error} reload={reload}>
        {(preview) => <ReturnForm key={preview.invoiceId} preview={preview} onStale={reload} />}
      </Loadable>
    </ManagePage>
  );
}

function ReturnForm({ preview, onStale }: { preview: SalesReturnPreview; onStale: () => void }) {
  const navigate = useNavigate();
  const { openSnackbar } = useSnackbar();
  const [customer, setCustomer] = useState<OrderCustomer | null>(null);
  const [outcomes, setOutcomes] = useState<Record<string, SalesReturnOutcome>>({});
  const [reason, setReason] = useState("");
  const [method, setMethod] = useState<SalesReturnRefundMethod | "">("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<{ body: CreateSalesReturn; message: string; asksOwner: boolean } | null>(null);
  const [lot, setLot] = useState<{ body: CreateSalesReturn; question: ThrownAwayLotQuestion } | null>(null);
  const sending = useRef(false);

  // CLAIM-03.2: khi đổi hồ sơ, chỉ dùng phần tiền của đúng khách đã chọn.
  const customerId = customer?.id;
  const chosen = useLoad(async () => customerId ? { customerId, preview: await salesReturnPreview(preview.invoiceId, customerId) } : null, [preview.invoiceId, customerId]);
  const selected = customerId && chosen.data?.customerId === customerId ? chosen.data.preview : null;
  const current = preview.requiresCustomer ? selected : preview;
  const shown = current ?? preview;
  const claim = salesReturnClaim(shown);
  const locked = busy || !!confirm || !!lot;

  async function send(body: CreateSalesReturn) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    setConfirm(null);
    setLot(null);
    try {
      const saved = await createSalesReturn(preview.invoiceId, body);
      const refundPart = saved.return.refundPart ?? 0;
      const paid = refundPart > 0 ? ` Đã ghi nhận trả lại khách ${money(refundPart)}${saved.return.voucherCode ? ` (phiếu chi ${saved.return.voucherCode})` : ""}.` : "";
      const owed = saved.owedBack > 0 ? ` HTX còn nợ lại khách ${money(saved.owedBack)}.` : "";
      openSnackbar({ text: `Đã lập phiếu trả hàng ${saved.return.code}.${paid}${owed}`, type: "success", duration: 5000 });
      navigate(-1);
    } catch (err) {
      const question = thrownAwayLotQuestion(err);
      if (question && !body.thrownAwayLots.some((answer) => answer.harvestLotId === question.harvestLotId)) {
        setLot({ body, question });
      } else if (!body.ownerAgreed && isApiError(err, "MSG-CLAIM-04") && err.status === 409) {
        setConfirm({ body, message: errorText(err), asksOwner: true });
      } else if (returnNeedsReload(err)) {
        openSnackbar({ text: errorText(err), type: "error", duration: 6000 });
        onStale();
      } else {
        setError(errorText(err));
      }
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  function askToSave() {
    if (locked || !current) return;
    const text = reason.trim();
    if (!text) { setError("Ghi lý do trả hàng."); return; }
    const refund = salesReturnRefund(current.refundPart, method, reference);
    if ((current.refundPart ?? 0) > 0 && !refund) { setError("Chọn cách trả lại tiền cho khách."); return; }
    const body: CreateSalesReturn = {
      reason: text, rowVersion: current.rowVersion, lines: salesReturnLines(current, outcomes), thrownAwayLots: [],
      ...(customerId ? { customerId } : {}), ...(claim ? { qualityClaimId: claim.id } : {}), ...(refund ? { refund } : {}),
    };
    const summary = current.ownerMustAgree
      ? `Chủ HTX đã đồng ý nhận lại toàn bộ hàng của hóa đơn ${current.invoiceCode} và quyết định phần hàu nào được bán lại chưa?`
      : `Lập phiếu trả toàn bộ hàng của hóa đơn ${current.invoiceCode}, trị giá ${money(current.value)}?`;
    const paid = refund ? ` Phiếu sẽ ghi nhận chi trả lại khách ${money(current.refundPart)}.` : "";
    setError("");
    setConfirm({ body, message: `${summary}${paid}`, asksOwner: current.ownerMustAgree });
  }

  function pickCustomer(next: OrderCustomer | null) {
    setCustomer(next);
    setMethod("");
    setReference("");
    setError("");
  }

  return (
    <>
      <p className="form__intro">Phiếu này trả toàn bộ hàng trên hóa đơn.</p>
      {preview.requiresCustomer && (
        <Section title="Hồ sơ khách hàng">
          <p className="form__hint">Hóa đơn khách lẻ cần gắn với hồ sơ khách hàng để tính công nợ và tiền trả lại.</p>
          {customer ? (
            <div className="card form">
              <p>{customer.name} · {customer.code}</p>
              <Button fullWidth size="large" variant="secondary" disabled={locked} onClick={() => pickCustomer(null)}>Đổi khách hàng</Button>
              <Loadable data={selected} error={chosen.error} reload={() => void chosen.reload()}>{() => null}</Loadable>
            </div>
          ) : (
            <CustomerSearch onPick={pickCustomer} emptyText="Không tìm thấy hồ sơ khách hàng đang dùng. Có thể thêm hồ sơ ở mục Khách hàng." />
          )}
        </Section>
      )}
      <SalesReturnMoney preview={shown} context={[["Khách hàng", customer?.name ?? shown.customer?.name ?? "Khách lẻ"], ["Khiếu nại", claim?.code]]} />
      <SalesReturnLines preview={shown} outcomes={outcomes} onChoose={(id, outcome) => setOutcomes((previous) => ({ ...previous, [id]: outcome }))} disabled={locked} />
      {(shown.refundPart ?? 0) > 0 && (
        <Section title="Cách trả lại tiền (bắt buộc)">
          <div className="card form">
            <fieldset disabled={locked}>
              <Chips options={REFUND_METHODS} value={method} onChange={setMethod} />
            </fieldset>
            {method === "OtherTransfer" && <Input label="Mã giao dịch ngân hàng (không bắt buộc)" value={reference}
              onChange={(event) => setReference(event.target.value)} maxLength={SALES_RETURN_LIMITS.bankReference} disabled={locked} />}
          </div>
        </Section>
      )}
      <Section title="Lý do trả hàng">
        <div className="card form">
          <Input.TextArea label="Lý do (bắt buộc)" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={SALES_RETURN_LIMITS.reason} showCount disabled={locked} />
          <FormError text={error} />
          <Button fullWidth size="large" loading={busy} disabled={locked || !current} onClick={askToSave}>Lập phiếu trả hàng</Button>
        </div>
      </Section>
      <ConfirmSheet visible={!!confirm} title={confirm?.asksOwner ? "Xác nhận Chủ HTX đã đồng ý" : "Lập phiếu trả hàng?"}
        message={confirm?.message} confirmText={confirm?.asksOwner ? "Chủ HTX đã đồng ý" : "Lập phiếu trả hàng"}
        onClose={() => setConfirm(null)} onConfirm={() => {
          if (confirm) void send(confirm.asksOwner ? { ...confirm.body, ownerAgreed: true } : confirm.body);
        }} />
      <LotQuestionSheet question={lot?.question ?? null} busy={busy} onClose={() => setLot(null)} onAnswer={(answer) => {
        if (lot) void send({ ...lot.body, thrownAwayLots: [...lot.body.thrownAwayLots, answer] });
      }} />
    </>
  );
}
