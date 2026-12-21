import type { PurchaseFilter, PurchaseRequest } from "@/features/sales/models/PurchaseRequest";
import { useAtomValue } from "jotai";
import { useEffect, useRef, useState } from "react";
import { Button, Checkbox, Input, Sheet, useLocation } from "zmp-ui";
import DateField from "@/components/DateField/DateField";
import FormError from "@/components/FormError/FormError";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { PurchaseBadge, PurchaseFacts, PurchasePager, PURCHASE_FILTERS } from "@/features/sales/components/PurchaseRequest/PurchaseRequest";
import SalesGate from "@/features/sales/components/SalesGate/SalesGate";
import OrderHarvestPlans from "@/features/sales/components/OrderHarvestPlans/OrderHarvestPlans";
import ProposeTermsSheet from "@/features/sales/components/ProposeTermsSheet/ProposeTermsSheet";
import StockLots from "@/features/sales/components/StockLots/StockLots";
import { lotsForSale } from "@/features/sales/services/invoiceService";
import { lotsCover, stockLotsOf } from "@/features/sales/utils/stockLots";
import PurchaseWorkPlan from "@/features/sales/components/PurchaseWorkPlan/PurchaseWorkPlan";
import { Chips } from "@/components/Chips/Chips";
import { Empty } from "@/components/Empty/Empty";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { harvestPlansOfOrder, orderPlansStaffed, PLAN_STATUS } from "@/features/farming/services/harvestPlanService";
import { useLoad } from "@/hooks/useLoad";
import { errorText } from "@/utils/errorText";
import { date, num, todayIso } from "@/utils/format";
import { getPurchaseRequest, listPurchaseRequests, pickupDateError, acceptPurchaseRequest, allowsHarvestPlan, cancelRecordedPurchaseRequest, declinePurchaseRequest, isAwaitingAnswer, PURCHASE_STATUS, wholeCages } from "@/features/sales/services/salesService";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import "@/features/sales/styles/sales.scss";

export default function PurchaseRequestsPage() { return <SalesGate mode="inbox"><Inbox /></SalesGate>; }
function Inbox() {
  const owner = useAtomValue(permissionsAtom)?.isCooperativeOwner;
  const openId = new URLSearchParams(useLocation().search).get("open");
  const [filter, setFilter] = useState<PurchaseFilter>("all"); const [page, setPage] = useState(1);
  const list = useLoad(() => listPurchaseRequests(filter, page), [filter, page]);
  const [selected, setSelected] = useState<PurchaseRequest | null>(null);
  const [decision, setDecision] = useState<boolean | null>(null); const [cages, setCages] = useState("");
  const [pickup, setPickup] = useState(todayIso); const [note, setNote] = useState(""); const [payLater, setPayLater] = useState(false);
  const [busy, setBusy] = useState(false); const lock = useRef(false);
  const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [proposing, setProposing] = useState(false); const [cancelling, setCancelling] = useState(false);
  // Kế hoạch thu hoạch (KHT) của đơn mà yêu cầu tạo ra: hiện ở chi tiết và quyết định nút nhận đơn khi yêu cầu không có kế hoạch ngày làm riêng.
  const orderId = owner ? selected?.salesOrderId ?? null : null;
  const orderPlans = useLoad(() => (orderId ? harvestPlansOfOrder(orderId) : Promise.resolve({ items: [], page: 1, pageSize: 20, total: 0 })), [orderId, selected?.rowVersion]);
  // Chưa có kế hoạch nào thì đơn có thể bán từ các lô đã cân còn dư (quyết định 22/12/2026).
  const noPlan = !!owner && !!selected && !selected.workPlan && isAwaitingAnswer(selected.statusId) && (!orderId || (!!orderPlans.data && orderPlans.data.items.every(p => p.statusId === PLAN_STATUS.cancelled)));
  const productId = noPlan ? selected.productId : null;
  const stock = useLoad(async () => (productId ? stockLotsOf((await lotsForSale(null)).lots, productId) : []), [productId, selected?.rowVersion]);
  const [lotIds, setLotIds] = useState<string[]>([]);
  useEffect(() => setLotIds([]), [selected?.id]);
  const chosenLots = noPlan ? (stock.data ?? []).filter(lot => lotIds.includes(lot.id)) : [];
  const open = async (id: string) => {
    if (lock.current) return; lock.current = true; setBusy(true); setError(""); setNotice("");
    try { setSelected(await getPurchaseRequest(id)); }
    catch (e) { setError(errorText(e)); } finally { lock.current = false; setBusy(false); }
  };
  // Mở thẳng yêu cầu khi đi từ thông báo (`?open=<id>`).
  useEffect(() => { if (openId) void open(openId); }, [openId]);
  const choose = (accept: boolean) => {
    if (!selected) return;
    const pickupDay = selected.staffing?.pickupDate ?? selected.agreedPickupDate ?? selected.pickupDate;
    setDecision(accept); setCages(String(selected.staffing?.cages ?? selected.agreedCages));
    setPickup(pickupDay < todayIso() ? todayIso() : pickupDay); setNote(""); setPayLater(false); setError("");
  };
  const save = async () => {
    if (!selected || decision === null || lock.current) return;
    const count = wholeCages(cages);
    if (decision && (count === null || count > selected.agreedCages)) { setError(`Số lồng chấp nhận phải là số nguyên từ 1 đến ${num(selected.agreedCages, "lồng")} đã thống nhất.`); return; }
    if (decision && pickupDateError(pickup)) { setError(pickupDateError(pickup)); return; }
    if (decision && selected.workPlan && pickup < selected.workPlan.workDate) { setError(`Ngày giao không được trước ngày thu hoạch ${date(selected.workPlan.workDate)}.`); return; }
    if (!decision && !note.trim()) { setError("Nhập lý do từ chối cho thương lái."); return; }
    lock.current = true; setBusy(true); setError("");
    try {
      setSelected(decision ? await acceptPurchaseRequest(selected, { acceptedCages: count!, pickupDate: pickup, payLaterAgreed: payLater, note: note.trim(), ...(chosenLots.length ? { harvestLotIds: chosenLots.map(lot => lot.id) } : {}) }) : await declinePurchaseRequest(selected, note.trim()));
      setDecision(null); setNotice("Đã gửi phản hồi cho thương lái."); await list.reload();
    } catch (e) { setError(errorText(e)); } finally { lock.current = false; setBusy(false); }
  };
  /** "Quay lại" từ chi tiết về danh sách trên cùng màn; đang gửi thì chờ xong. */
  const backToList = () => { if (lock.current) return; setSelected(null); setError(""); setNotice(""); void list.reload(); };
  const cancelRecorded = async (reason: string) => {
    if (!selected || lock.current) return false;
    lock.current = true; setBusy(true); setError("");
    try { setSelected(await cancelRecordedPurchaseRequest(selected, reason)); setCancelling(false); setNotice("Đã hủy yêu cầu."); await list.reload(); return true; }
    catch (e) { setError(errorText(e)); return false; } finally { lock.current = false; setBusy(false); }
  };
  const waitingTrader = selected?.statusId === PURCHASE_STATUS.awaitingTraderAgreement;
  const canDecide = !!owner && !!selected && (isAwaitingAnswer(selected.statusId) || waitingTrader);
  // Quyết định 29/11/2026: chỉ nhận đơn khi việc thu của yêu cầu đã đủ người: kế hoạch ngày làm riêng của yêu cầu (cách cũ của điện thoại), không có thì
  // mọi bè của kế hoạch thu hoạch (KHT) phục vụ đơn, như bản web. Backend kiểm tra lại khi nhận.
  const harvestStaffed = selected?.workPlan ? selected.workPlan.staffed : orderPlansStaffed(orderPlans.data?.items ?? []);
  const canAccept = !!selected && isAwaitingAnswer(selected.statusId) && (harvestStaffed || lotsCover(chosenLots, selected.estimate?.kg ?? null));
  // Không đủ người hoặc muốn đổi bất cứ gì thì gửi điều chỉnh cho thương lái, cả khi đã có kế hoạch; yêu cầu mời ca kiểu cũ thì giữ điều kiện.
  const canPropose = !!owner && !!selected && selected.statusId === PURCHASE_STATUS.awaitingResponse && !selected.staffing;
  const footer = canDecide ? <div className="sheet-actions">
    {!waitingTrader && <Button fullWidth size="large" disabled={busy || !canAccept} onClick={() => choose(true)}>Chấp nhận đơn</Button>}
    <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => choose(false)}>Từ chối đơn</Button>
  </div> : undefined;
  return <ManagePage title={selected ? "Chi tiết yêu cầu mua" : "Yêu cầu mua của thương lái"} footer={footer} onBack={selected ? backToList : undefined}>
    {notice && <p className="card form sales-notice" role="status">{notice}</p>}{decision === null && <FormError text={error} />}
    {selected ? <>
      <PurchaseFacts row={selected} />
      {owner && selected.workPlan && <PurchaseWorkPlan row={selected} />}
      {owner && selected.salesOrderId && ((!selected.workPlan && allowsHarvestPlan(selected.statusId)) || selected.statusId === PURCHASE_STATUS.accepted) && (
        <OrderHarvestPlans key={`plans-${selected.id}`} salesOrderId={selected.salesOrderId} salesOrderCode={selected.salesOrderCode ?? null}
          plans={orderPlans.data} error={orderPlans.error} reload={() => void orderPlans.reload()} canCreate={!selected.workPlan && allowsHarvestPlan(selected.statusId)}
          nextStep="mời đủ người rồi mới nhận đơn." />
      )}
      {noPlan && <StockLots lots={stock.data} error={stock.error} reload={() => void stock.reload()} neededKg={selected.estimate?.kg ?? null} chosen={lotIds} busy={busy} onChoose={setLotIds} />}
      {canDecide && !waitingTrader && !canAccept && <div className="button-stack"><p className="form__hint">Chưa nhận đơn được: chọn lô còn dư đủ kg, hoặc cần kế hoạch thu hoạch đủ người ở mọi bè. Không đủ người thì gửi điều chỉnh số lồng cho thương lái.</p></div>}
      {(canPropose || (owner && selected.canCancel)) && <div className="button-stack">
        {canPropose && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setProposing(true)}>Gửi điều chỉnh cho thương lái</Button>}
        {owner && selected.canCancel && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setCancelling(true)}>Hủy yêu cầu (khách báo hủy)</Button>}
      </div>}
      <div className="button-stack"><Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => void open(selected.id)}>Cập nhật yêu cầu</Button></div>
    </> : <>
      <p className="sales-filter-label">Lọc theo trạng thái</p>
      <Chips options={PURCHASE_FILTERS} value={filter} onChange={v => { setFilter(v); setPage(1); }} />
      <Loadable data={list.data} error={list.error} reload={() => void list.reload()}>{data => <>
        {data.items.length ? <Rows>{data.items.map(row => <Row key={row.id} title={`${row.customer.name} · ${row.productName}`} meta={`${row.code} · ${num(row.agreedCages, "lồng")} · ${date(row.agreedPickupDate ?? row.pickupDate)}`} badge={<PurchaseBadge statusId={row.statusId} fulfilled={row.fulfilled} />} onClick={() => void open(row.id)} />)}</Rows> : <Empty title="Chưa có yêu cầu mua ở trạng thái này" />}
        <PurchasePager page={page} total={data.total} onChange={setPage} />
      </>}</Loadable>
      {list.data && list.error && <FormError text={list.error} />}
      <div className="button-stack"><Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => void list.reload()}>Tải lại</Button></div>
    </>}
    <Sheet visible={decision !== null} onClose={() => { if (!busy) setDecision(null); }} autoHeight mask handler title={decision ? "Chấp nhận yêu cầu mua" : "Từ chối yêu cầu mua"}>
      <div className="sheet-form form"><p>{selected?.customer.name} · {selected?.productName}</p>
        {decision && <><Input label={`Số lồng nhận (tối đa ${selected ? num(selected.agreedCages, "lồng") : ""})`} inputMode="numeric" value={cages} disabled={busy} onChange={e => setCages(e.target.value)} />
          <DateField label="Ngày giao hàng" value={pickup} disabled={busy} onChange={setPickup} />
          <Checkbox className="sales-option" value="pay-later" checked={payLater} disabled={busy} onChange={e => setPayLater(e.target.checked)}>Cho phép thương lái trả sau</Checkbox></>}
        <Input.TextArea label={decision ? "Phản hồi (không bắt buộc)" : "Lý do từ chối (bắt buộc)"} value={note} maxLength={500} showCount disabled={busy} onChange={e => setNote(e.target.value)} />
        <FormError text={error} />
        <div className="sheet-actions">
          <Button fullWidth size="large" disabled={busy} loading={busy} onClick={() => void save()}>Gửi phản hồi</Button>
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setDecision(null)}>Không, quay lại</Button>
        </div>
      </div>
    </Sheet>
    {selected && <ProposeTermsSheet row={selected} visible={proposing} onClose={() => setProposing(false)}
      onSaved={row => { setSelected(row); setProposing(false); setNotice("Đã gửi điều chỉnh cho thương lái. Chờ thương lái trả lời."); void list.reload(); }} />}
    <ReasonSheet visible={cancelling} title="Hủy yêu cầu" intro="Khách gọi báo hủy: ghi lý do để lưu lại. Đơn nháp đi kèm cũng bị hủy." confirmText="Hủy yêu cầu"
      required danger busy={busy} onClose={() => setCancelling(false)} onConfirm={cancelRecorded} />
  </ManagePage>;
}
