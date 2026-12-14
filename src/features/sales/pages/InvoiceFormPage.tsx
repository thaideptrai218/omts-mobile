import type {
  InvoiceAnswers, InvoiceForm, InvoiceLineDraft, InvoiceLineGroup, InvoicePayMode, InvoiceProposal, InvoiceQuestion, InvoiceTotals, LotForSale, OrderSheet,
} from "@/features/sales/models/InvoiceEditor";
import type { SalesInvoice } from "@/features/sales/models/SalesInvoice";
import type { OrderProduct } from "@/features/sales/models/SalesProduct";
import { useAtomValue } from "jotai";
import { useRef, useState } from "react";
import { Button, Input, Select, useNavigate, useParams, useSnackbar } from "zmp-ui";

import { Chips } from "@/components/Chips/Chips";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { Section } from "@/components/Section/Section";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { InvoiceGroupCard } from "@/features/sales/components/InvoiceGroupCard/InvoiceGroupCard";
import { InvoiceLotSheet } from "@/features/sales/components/InvoiceLotSheet/InvoiceLotSheet";
import { InvoiceQuestionSheet } from "@/features/sales/components/InvoiceQuestionSheet/InvoiceQuestionSheet";
import SalesGate from "@/features/sales/components/SalesGate/SalesGate";
import { createInvoice, getInvoice, invoiceProposal, lotsForSale, updateInvoice } from "@/features/sales/services/invoiceService";
import { getSalesOrder, listOrderProducts } from "@/features/sales/services/salesOrderService";
import {
  createInvoiceBody, discountShare, dropLot, extraLine, groupLines, INVOICE_LIMITS, invoiceProblem, invoiceTotals, kgLeftForLine, linesOfInvoice, NO_ANSWERS, savedTakes, startLines, subtotalOf,
  takeLot, takeSheet, updateInvoiceBody,
} from "@/features/sales/utils/invoiceEditor";
import { answerInvoice, invoiceQuestion } from "@/features/sales/utils/invoiceQuestions";
import { useLoad } from "@/hooks/useLoad";
import { ApiError } from "@/services/errors";
import { errorText } from "@/utils/errorText";
import { money, num } from "@/utils/format";
import { newOperationId } from "@/utils/operationId";
import { hasPermissionAction } from "@/utils/permissionAction";
import "@/features/sales/styles/sales.scss";

/** Điều kiện bắt đầu của form: lập mới từ đơn, hoặc sửa hóa đơn đã có. */
type Start = { proposal: InvoiceProposal | null; invoice: SalesInvoice | null; lines: InvoiceLineDraft[]; lots: LotForSale[] | null; sheets: OrderSheet[] };

const PAY_MODES: [InvoicePayMode, string][] = [["cash", "Tiền mặt"], ["later", "Trả sau (ghi nợ)"]];

function saleChoices(orderId: string | null, canReadLots: boolean) {
  if (!canReadLots) return Promise.resolve(null);
  return lotsForSale(orderId).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 403) return null;
    throw e;
  });
}

async function startNew(orderId: string, canReadLots: boolean): Promise<Start> {
  const [proposal, sale] = await Promise.all([invoiceProposal(orderId), saleChoices(orderId, canReadLots)]);
  const sheets = sale?.orderSheets ?? [], lots = sale?.lots ?? null;
  return { proposal, invoice: null, lots, sheets, lines: startLines(proposal, lots, sheets, newOperationId) };
}

async function startEdit(invoiceId: string, canReadLots: boolean, canReadOrder: boolean): Promise<Start> {
  const invoice = await getInvoice(invoiceId);
  const orderId = invoice.salesOrder?.id ?? null;
  if (!invoice.allowedActions?.includes("Edit")) return { proposal: null, invoice, lots: null, sheets: [], lines: [] };
  // Số lượng của đơn chỉ để đối chiếu; các dòng hóa đơn đã có mã lô và phiếu cân.
  const [sale, order] = await Promise.all([saleChoices(orderId, canReadLots), canReadOrder && orderId ? getSalesOrder(orderId).catch(() => null) : null]);
  return { proposal: null, invoice, lots: sale?.lots ?? null, sheets: sale?.orderSheets ?? [], lines: linesOfInvoice(invoice, order) };
}

/** Lập hóa đơn từ đơn đặt hàng (`/manage/sales-orders/:orderId/invoice`) và sửa hóa đơn (`/manage/invoices/:id/edit`), theo màn "Xử lý đặt hàng" của bản web. */
export default function InvoiceFormPage() { return <SalesGate mode="invoices"><Loader /></SalesGate>; }

function Loader() {
  const { orderId = "", id = "" } = useParams();
  const permissions = useAtomValue(permissionsAtom);
  const canReadLots = hasPermissionAction(permissions, "HARVESTS", "View");
  const canReadOrder = hasPermissionAction(permissions, "SALES_ORDERS", "View");
  const canOpen = id ? hasPermissionAction(permissions, "SALES_INVOICES", "View") && hasPermissionAction(permissions, "SALES_INVOICES", "Edit")
    : hasPermissionAction(permissions, "SALES_INVOICES", "Create");
  const title = id ? "Sửa hóa đơn" : "Lập hóa đơn";
  const loaded = useLoad(() => !canOpen ? Promise.resolve(null) : id ? startEdit(id, canReadLots, canReadOrder) : startNew(orderId, canReadLots),
    [id, orderId, canOpen, canReadLots, canReadOrder]);
  if (!canOpen) return <ManagePage title={title}><Empty icon="zi-lock" title={`Bạn chưa có quyền ${id ? "sửa" : "lập"} hóa đơn`} /></ManagePage>;
  const start = loaded.data;
  if (start?.invoice && !start.invoice.allowedActions?.includes("Edit")) {
    return <ManagePage title={title}><Empty icon="zi-lock" title="Không sửa được hóa đơn này" text="Cần quyền sửa trong vùng của hóa đơn. Hóa đơn phải còn hiệu lực và chưa có phiếu trả hàng." /></ManagePage>;
  }
  if (start) return <Form key={start.invoice?.rowVersion ?? start.proposal?.order.id} start={start} />;
  return <ManagePage title={title}><Loadable data={start} error={loaded.error} reload={() => void loaded.reload()}>{() => null}</Loadable></ManagePage>;
}

/** Tiền dư sau khi lập hóa đơn: trả lại khách, hoặc đã trừ vào nợ cũ. */
const extraNote = (change: number, subtracted: number) =>
  [change > 0 && `Trả lại khách ${money(change)}.`, subtracted > 0 && `Đã trừ ${money(subtracted)} vào nợ cũ.`].filter(Boolean).join(" ");

function Form({ start }: { start: Start }) {
  const { proposal, invoice, sheets } = start;
  const lots = start.lots ?? [];
  const hasLotChoices = start.lots !== null;
  const navigate = useNavigate();
  const { openSnackbar } = useSnackbar();
  const owner = !!useAtomValue(permissionsAtom)?.isCooperativeOwner;
  const walkIn = proposal?.walkInCustomer ?? invoice?.walkInCustomer ?? false;
  const [lines, setLines] = useState<InvoiceLineDraft[]>(start.lines);
  const [note, setNote] = useState(invoice?.note ?? "");
  const [otherCharges, setOtherCharges] = useState(invoice?.otherCharges ? num(invoice.otherCharges) : "");
  // Giảm giá của hóa đơn mới theo tỷ lệ tiền hàng của đơn, cho tới khi người lập tự sửa.
  const [typedDiscount, setTypedDiscount] = useState<string | null>(invoice ? (invoice.discount ? num(invoice.discount) : "") : null);
  const [payMode, setPayMode] = useState<InvoicePayMode>("cash");
  const [cash, setCash] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);
  const [question, setQuestion] = useState<{ ask: InvoiceQuestion; answers: InvoiceAnswers } | null>(null);
  // Kg và phiếu cân mà hóa đơn đang sửa đã giữ: được lấy lại.
  const [saved] = useState(() => savedTakes(start.lines));
  const [ownSheets] = useState<ReadonlySet<string>>(() => new Set(start.lines.filter((l) => l.lineId && l.sheetId).map((l) => l.sheetId as string)));
  // Mã chống gửi trùng: cùng nội dung thì cùng mã, đổi nội dung thì mã mới (như bản web).
  const sending = useRef({ signature: "", key: "" });

  const proposedDiscount = proposal ? discountShare(proposal, subtotalOf(lines)) : 0;
  const discount = typedDiscount ?? (proposedDiscount > 0 ? num(proposedDiscount) : "");
  const form: InvoiceForm = { lines, note, discount, otherCharges, cash, payMode, walkIn };
  const totals = invoiceTotals(form, proposal?.advanceLeft ?? 0);
  const groups = groupLines(lines);
  const pickingGroup = groups.find((g) => g.key === picking) ?? null;
  const set = (next: InvoiceLineDraft[]) => { setLines(next); setError(""); };
  const changeGroup = (next: InvoiceLineDraft[]) => set(lines.map((line) => next.find((n) => n.key === line.key) ?? line));

  const save = async (answers: InvoiceAnswers = NO_ANSWERS) => {
    if (busy) return;
    const problem = invoiceProblem(form, totals, lots, saved, !!invoice);
    if (problem) { setError(problem); return; }
    const signature = JSON.stringify(form);
    if (sending.current.signature !== signature) sending.current = { signature, key: newOperationId() };
    setBusy(true); setError("");
    try {
      if (invoice) {
        const sent = await updateInvoice(invoice.id, updateInvoiceBody(invoice, form, totals, answers));
        openSnackbar({ text: `Đã lưu hóa đơn ${sent.invoice.code}.`, type: "success", duration: 4000 });
        navigate(-1);
      } else if (proposal) {
        const result = await createInvoice(createInvoiceBody(proposal.order.id, form, totals, answers, sending.current.key));
        openSnackbar({ text: `Đã lập hóa đơn ${result.invoice.code}. ${extraNote(result.change, result.subtractedFromDebt)}`.trim(), type: "success", duration: 6000 });
        navigate(`/manage/invoices/${result.invoice.id}`, { replace: true });
      }
    } catch (e) {
      const ask = invoiceQuestion(e);
      if (ask) setQuestion({ ask, answers });
      else { setQuestion(null); setError(errorText(e)); }
    } finally {
      setBusy(false);
    }
  };

  const customer = proposal ? proposal.customer : invoice?.customer;
  const closePicker = () => setPicking(null);
  return (
    <ManagePage title={invoice ? `Sửa hóa đơn ${invoice.code}` : "Lập hóa đơn"}
      footer={<Button fullWidth size="large" loading={busy} disabled={busy || (!hasLotChoices && !lines.some(l => l.lotId))} onClick={() => void save()}>{invoice ? "Lưu hóa đơn" : "Lập hóa đơn"}</Button>}>
      <div className="form">
        <Facts items={[
          ["Đơn đặt hàng", proposal?.order.code ?? invoice?.salesOrder?.code],
          ["Khách hàng", walkIn || !customer ? "Khách lẻ" : customer.name],
          ["Số điện thoại", customer?.phoneNumber],
          ["Mã hóa đơn", proposal?.nextCode ? `${proposal.nextCode} (tự động)` : null],
        ]} />
        <Section step={1} title="Hàng giao">
          <div className="form">
            {!hasLotChoices && <p className="form__hint">Bạn cần quyền xem lô thu hoạch để chọn lô hoặc phiếu cân khác.</p>}
            {groups.map((group) => (
              <InvoiceGroupCard key={group.key} group={group} owner={owner} disabled={busy} kgLeft={(line) => kgLeftForLine(line, lines, lots, saved)} onChange={changeGroup}
                onPickLot={hasLotChoices ? () => setPicking(group.key) : undefined} onDropLot={(key) => set(dropLot(lines, key))}
                onRemove={group.lines[0].orderLineId || groups.length === 1 ? undefined : () => set(lines.filter((line) => !group.lines.some((g) => g.key === line.key)))} />
            ))}
            {hasLotChoices && <ExtraProduct groups={groups} owner={owner} disabled={busy} onAdd={(line) => set([...lines, line])} />}
          </div>
        </Section>
        <Section step={2} title="Giảm giá và ghi chú">
          <div className="form card">
            <NumberInput label="Giảm giá (đồng, không bắt buộc)" value={discount} disabled={busy} onChange={(value) => { setTypedDiscount(value); setError(""); }} helperText={owner ? undefined : "Giảm giá cần Chủ HTX đồng ý."} />
            <NumberInput label="Chi phí khác (đồng, không bắt buộc)" value={otherCharges} disabled={busy} onChange={(value) => { setOtherCharges(value); setError(""); }} />
            <Input.TextArea label="Ghi chú (không bắt buộc)" value={note} maxLength={INVOICE_LIMITS.note} showCount disabled={busy} onChange={(e) => setNote(e.target.value)} />
          </div>
        </Section>
        <Section step={3} title="Tiền của hóa đơn">
          <div className="form">
            <MoneyFacts totals={totals} invoice={invoice} />
            {!invoice && (
              <div className="form card">
                {!walkIn && <Chips options={PAY_MODES} value={payMode} onChange={(mode) => { if (!busy) { setPayMode(mode); setCash(""); setError(""); } }} />}
                <NumberInput label={payMode === "cash" ? "Tiền mặt khách đưa" : "Tiền mặt khách đưa trước (không bắt buộc)"} value={cash} disabled={busy} onChange={(value) => { setCash(value); setError(""); }}
                  helperText={payMode === "cash" && !cash.trim() ? `Để trống là trả đủ ${money(totals.due)}.` : undefined} />
                {totals.rest > 0 && <p className="form__hint">Còn {money(totals.rest)} {payMode === "later" ? "ghi vào công nợ của khách, cần Chủ HTX đồng ý." : "chưa thu."}</p>}
                {totals.extra > 0 && <p className="form__hint">Khách đưa dư {money(totals.extra)}.</p>}
                {!walkIn && <p className="form__hint">Khách chuyển khoản: chọn Trả sau, rồi khách trả trong app hoặc HTX ghi phiếu thu ở Công nợ.</p>}
              </div>
            )}
          </div>
        </Section>
        <FormError text={error} />
      </div>
      <InvoiceLotSheet group={pickingGroup} lots={lots} sheets={sheets} ownSheets={ownSheets} onClose={closePicker}
        onPickLot={(lot) => { if (picking) set(takeLot(lines, picking, lot, newOperationId(), saved, lots)); closePicker(); }}
        onPickSheet={(sheet) => { if (picking) set(takeSheet(lines, picking, sheet, newOperationId())); closePicker(); }} />
      <InvoiceQuestionSheet question={question?.ask ?? null} busy={busy} onClose={() => setQuestion(null)}
        onAnswer={(yes) => { if (question) void save(answerInvoice(question.answers, question.ask.field, yes)); }} />
    </ManagePage>
  );
}

function MoneyFacts({ totals, invoice }: { totals: InvoiceTotals; invoice: SalesInvoice | null }) {
  const cut = invoice?.priceCutTotal ?? 0, total = totals.total - cut;
  const difference = invoice ? total - invoice.total : 0;
  return <Facts items={[
    ["Tiền hàng", money(totals.subtotal)],
    ["Thuế GTGT", totals.vatTotal > 0 ? money(totals.vatTotal) : null],
    ["Giảm giá", totals.discount > 0 ? money(totals.discount) : null],
    ["Chi phí khác", totals.otherCharges > 0 ? money(totals.otherCharges) : null],
    ["Giảm giá sau khiếu nại", cut > 0 ? money(cut) : null],
    ["Khách cần trả", money(total)],
    ["Trừ tiền ứng của đơn", !invoice && totals.advance > 0 ? money(totals.advance) : null],
    ["Còn phải thu", !invoice && totals.advance > 0 ? money(totals.due) : null],
    ["Công nợ của khách", !invoice ? null : difference > 0 ? `tăng ${money(difference)}` : difference < 0 ? `giảm ${money(-difference)}` : "không đổi"],
  ]} />;
}

/** Thêm hàng khách mua thêm ngoài đơn; danh sách sản phẩm chỉ tải khi bấm. */
function ExtraProduct({ groups, owner, disabled, onAdd }: { groups: InvoiceLineGroup[]; owner: boolean; disabled: boolean; onAdd: (line: InvoiceLineDraft) => void }) {
  const [open, setOpen] = useState(false);
  if (!open) return <Button fullWidth size="large" variant="secondary" disabled={disabled} onClick={() => setOpen(true)}>Thêm hàng ngoài đơn</Button>;
  return <ExtraProductPicker groups={groups} owner={owner} disabled={disabled} onAdd={(line) => { onAdd(line); setOpen(false); }} />;
}

function ExtraProductPicker({ groups, owner, disabled, onAdd }: { groups: InvoiceLineGroup[]; owner: boolean; disabled: boolean; onAdd: (line: InvoiceLineDraft) => void }) {
  const products = useLoad(() => listOrderProducts(owner), [owner]);
  const extra = new Set(groups.filter((g) => !g.lines[0].orderLineId).map((g) => g.lines[0].productId));
  const pick = (list: OrderProduct[], id: string) => {
    const product = list.find((p) => p.id === id), line = product && extraLine(product, newOperationId());
    if (line) onAdd(line);
  };
  return (
    <Loadable data={products.data} error={products.error} reload={() => void products.reload()}>
      {(list) => {
        const left = list.filter((p) => !extra.has(p.id));
        return left.length === 0 ? <p className="form__hint">Không còn sản phẩm nào để thêm.</p> : (
          <div className="card form">
            <Select label="Hàng ngoài đơn" placeholder="Chọn sản phẩm" closeOnSelect disabled={disabled} onChange={(v) => pick(left, String(v))}>
              {left.map((p) => <Select.Option key={p.id} value={p.id} title={`${p.name} (${p.code})`} />)}
            </Select>
          </div>
        );
      }}
    </Loadable>
  );
}
