import type { OrderDecisions, OrderDraft, OrderQuestion, OrderSource, SalesOrderView } from "@/features/sales/models/SalesOrder";
import { useAtomValue } from "jotai";
import { useRef, useState } from "react";
import { Button, Icon, Input, useNavigate, useParams, useSnackbar } from "zmp-ui";

import { Chips } from "@/components/Chips/Chips";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { Section } from "@/components/Section/Section";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import OrderCustomerPicker from "@/features/sales/components/OrderCustomerPicker/OrderCustomerPicker";
import OrderLineCard from "@/features/sales/components/OrderLineCard/OrderLineCard";
import SalesGate from "@/features/sales/components/SalesGate/SalesGate";
import { INVOICE_STATUS } from "@/features/sales/services/invoiceService";
import { createSalesOrder, getSalesOrder, listOrderProducts, updateSalesOrder } from "@/features/sales/services/salesOrderService";
import {
  buildOrderBody, draftOfOrder, MAX_ORDER_LINES, MAX_ORDER_NOTE, newOrderDraft, newOrderLine, NO_DECISIONS, orderDiscount, orderQuestion, orderTotals, validateOrder, withAnswer, withOrderProducts,
} from "@/features/sales/utils/orderForm";
import { SOURCE_TEXT } from "@/features/sales/utils/salesOrderText";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { errorText } from "@/utils/errorText";
import { money, toLocalInput } from "@/utils/format";
import { newOperationId } from "@/utils/operationId";
import "@/features/sales/styles/sales.scss";

const TITLE = "Tạo đơn mới";
const SOURCES: [OrderSource, string][] = [["Phone", SOURCE_TEXT.Phone], ["AtPort", SOURCE_TEXT.AtPort], ["App", SOURCE_TEXT.App]];

/** Tạo đơn đặt hàng cho khách lẻ hoặc thay khách có hồ sơ (`/manage/sales-orders/new`), và sửa đơn còn mở (`/manage/sales-orders/:id/edit`), theo form "Đặt hàng" của bản web. */
export default function SalesOrderFormPage() { return <SalesGate mode="orders"><Gate /></SalesGate>; }

function Gate() {
  const may = useBusinessPermission();
  const { id = "" } = useParams();
  if (id) return <EditGate id={id} />;
  if (!may("SALES_ORDERS", "Create")) return <ManagePage title={TITLE}><Empty icon="zi-lock" title="Bạn chưa có quyền tạo đơn đặt hàng" /></ManagePage>;
  return <OrderForm order={null} />;
}

function EditGate({ id }: { id: string }) {
  const order = useLoad(() => getSalesOrder(id), [id]);
  if (order.data?.allowedActions.includes("Edit")) return <OrderForm key={order.data.rowVersion} order={order.data} />;
  return (
    <ManagePage title="Sửa đơn">
      <Loadable data={order.data} error={order.error} reload={() => void order.reload()}>
        {(value) => <Empty icon="zi-lock" title={`Không sửa được đơn ${value.code}`} text="Chỉ sửa được đơn phiếu tạm hoặc đang giao hàng." />}
      </Loadable>
    </ManagePage>
  );
}

/**
 * Đơn mới lưu thành Phiếu tạm, mã đơn tự cấp, người nhận đặt là người lập. Chủ HTX chọn nguồn đặt; Quản lý vùng chỉ lập đơn tại cảng, và giá khác
 * bảng giá hay giảm giá thì máy chủ hỏi Chủ HTX đã đồng ý chưa (MSG-SALE-10). Sửa đơn thì gửi lại toàn bộ. Tiền khách trả trước ghi trên bản web.
 */
function OrderForm({ order }: { order: SalesOrderView | null }) {
  const navigate = useNavigate();
  const { openSnackbar } = useSnackbar();
  const owner = !!useAtomValue(permissionsAtom)?.isCooperativeOwner;
  const products = useLoad(() => listOrderProducts().then((list) => withOrderProducts(list, order)), [order]);
  // Mã chống gửi trùng sống cùng form: gửi lại sau lỗi mạng thì máy chủ trả đơn đã lưu, không tạo đơn thứ hai.
  const [draft, setDraft] = useState<OrderDraft>(() => (order ? draftOfOrder(order) : newOrderDraft(owner, newOperationId())));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [question, setQuestion] = useState<{ ask: OrderQuestion; decisions: OrderDecisions } | null>(null);

  const set = (patch: Partial<OrderDraft>) => { setDraft((current) => ({ ...current, ...patch })); setError(""); };
  const items = products.data ?? [];
  const totals = orderTotals(draft.lines, items, orderDiscount(draft.discount) ?? 0);
  const lockedCustomer = !!order && (order.advances.length > 0 || order.invoices.some((invoice) => invoice.statusId !== INVOICE_STATUS.cancelled));
  // Đơn từ yêu cầu mua của thương lái luôn có nguồn Ứng dụng.
  const choosesSource = owner && !order?.purchaseRequest;

  const save = async (decisions: OrderDecisions = NO_DECISIONS) => {
    if (lock.current) return;
    const problem = validateOrder(draft, items, toLocalInput(order?.orderedAt), !!order);
    if (problem) { setError(problem); return; }
    lock.current = true; setBusy(true); setError("");
    try {
      const body = buildOrderBody(draft, items, decisions);
      if (order) {
        const saved = await updateSalesOrder(order, body);
        openSnackbar({ text: `Đã lưu đơn ${saved.order.code}.`, type: "success", duration: 4000 });
        navigate(-1);
      } else {
        const saved = await createSalesOrder(body);
        openSnackbar({ text: `Đã tạo đơn ${saved.order.code}.${owner ? " Lập kế hoạch thu hoạch cho đơn ở màn này." : ""}`, type: "success", duration: 4000 });
        navigate(`/manage/sales-orders/${saved.order.id}`, { replace: true });
      }
    } catch (err) {
      const ask = orderQuestion(err);
      if (ask) setQuestion({ ask, decisions });
      else { setQuestion(null); setError(errorText(err)); }
    } finally {
      lock.current = false; setBusy(false);
    }
  };

  return (
    <ManagePage title={order ? `Sửa đơn ${order.code}` : TITLE}
      footer={<Button fullWidth size="large" loading={busy} disabled={busy || !products.data} onClick={() => void save()}>{order ? "Lưu đơn" : "Đặt hàng"}</Button>}>
      <div className="form">
        <Section step={1} title="Khách hàng">
          <OrderCustomerPicker walkIn={draft.walkIn} customer={draft.customer} disabled={busy} locked={lockedCustomer} onChange={(choice) => set(choice)} />
        </Section>

        <Section step={2} title="Hàng đặt">
          <Loadable data={products.data} error={products.error} reload={() => void products.reload()}>
            {(list) => list.length === 0 ? <Empty icon="zi-list-2" title="Chưa có sản phẩm đang bán" text="Chủ HTX thêm sản phẩm và giá ở bản web." /> : (
              <div className="form">
                {draft.lines.map((line, index) => (
                  <OrderLineCard key={line.key} index={index} line={line} products={list} owner={owner} disabled={busy} canRemove={draft.lines.length > 1}
                    onChange={(next) => set({ lines: draft.lines.map((l) => (l.key === line.key ? next : l)) })}
                    onRemove={() => set({ lines: draft.lines.filter((l) => l.key !== line.key) })} />
                ))}
                {draft.lines.length < MAX_ORDER_LINES && (
                  <Button fullWidth variant="secondary" size="large" prefixIcon={<Icon icon="zi-plus" />} disabled={busy} onClick={() => set({ lines: [...draft.lines, newOrderLine()] })}>
                    Thêm dòng hàng
                  </Button>
                )}
              </div>
            )}
          </Loadable>
        </Section>

        <Section step={3} title="Hẹn lấy hàng và ghi chú">
          <div className="form card">
            <Input label="Hẹn lấy hàng (không bắt buộc)" type={"datetime-local" as never} value={draft.pickupAt} disabled={busy} onChange={(e) => set({ pickupAt: e.target.value })} />
            {choosesSource ? (
              <>
                <p className="sales-filter-label">Nguồn đặt</p>
                <Chips options={SOURCES} value={draft.source} onChange={(source) => { if (!busy) set({ source }); }} />
              </>
            ) : (
              <p className="form__hint">Nguồn đặt: {SOURCE_TEXT[draft.source] ?? draft.source}.</p>
            )}
            <NumberInput label="Giảm giá cả đơn (đồng, không bắt buộc)" value={draft.discount} disabled={busy} onChange={(discount) => set({ discount })}
              helperText={owner ? undefined : "Giảm giá cần Chủ HTX đồng ý."} />
            <Input.TextArea label="Ghi chú (không bắt buộc)" value={draft.note} maxLength={MAX_ORDER_NOTE} showCount disabled={busy} onChange={(e) => set({ note: e.target.value })} />
          </div>
        </Section>

        <Section step={4} title="Tiền của đơn">
          <div className="form">
            <Facts items={[
              ["Tiền hàng", money(totals.subtotal)],
              ["Thuế GTGT", totals.vatTotal > 0 ? money(totals.vatTotal) : null],
              ["Giảm giá", totals.discount > 0 ? money(totals.discount) : null],
              ["Khách cần trả", money(totals.total)],
            ]} />
            <p className="form__hint">Số tiền tạm tính; máy chủ tính lại khi lưu. Tiền khách trả trước cho đơn ghi trên bản web.</p>
          </div>
        </Section>

        <FormError text={error} />
      </div>

      {/* Hộp hỏi giữ nguyên trong lúc gửi lại: máy chủ có thể hỏi tiếp (giá rồi giảm giá), câu hỏi mới thay vào chỗ.
          Đóng rồi mở ngay trong lúc ZaUI đang chạy hiệu ứng đóng thì hộp không hiện lại. */}
      <ConfirmSheet visible={!!question} busy={busy} title={question?.ask.title ?? ""} message={question?.ask.text ?? ""} confirmText="Chủ HTX đã đồng ý" cancelText="Quay lại sửa"
        onClose={() => { if (!busy) setQuestion(null); }}
        onConfirm={() => {
          if (!question) return;
          void save(withAnswer(question.decisions, question.ask.field));
        }} />
    </ManagePage>
  );
}
