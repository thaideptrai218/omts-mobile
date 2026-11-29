import type { TraderPurchaseRequest } from "@/features/sales/models/PurchaseRequest";
import { useEffect, useRef, useState } from "react";
import { Button, Input, Sheet } from "zmp-ui";
import DateField from "@/components/DateField/DateField";
import FormError from "@/components/FormError/FormError";
import { EstimateHint } from "@/features/sales/components/PurchaseRequest/PurchaseRequest";
import { counterProposal, estimateOf, pickupDateError, wholeCages, wholePrice } from "@/features/sales/services/salesService";
import { errorText } from "@/utils/errorText";
import { date, todayIso } from "@/utils/format";

/**
 * Thương lái gửi lại điều chỉnh cho đề xuất của HTX (quyết định 29/11/2026): số lồng, giá mỗi kg, ngày nhận, lời nhắn. Form điền sẵn theo đề xuất; điều kiện gửi lại
 * thay điều kiện cũ và yêu cầu quay về chờ HTX phản hồi. Ngày nhận không trước ngày HTX đã lập kế hoạch thu hoạch (`earliestPickupDate`).
 */
export default function CounterTermsSheet({ row, visible, onClose, onSaved }: {
  row: TraderPurchaseRequest; visible: boolean; onClose: () => void; onSaved: (row: TraderPurchaseRequest) => void;
}) {
  const [cages, setCages] = useState(""); const [price, setPrice] = useState(""); const [pickup, setPickup] = useState(todayIso); const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false); const lock = useRef(false); const [error, setError] = useState("");
  const proposal = row.proposal;
  const earliest = row.earliestPickupDate && row.earliestPickupDate > todayIso() ? row.earliestPickupDate : todayIso();
  useEffect(() => {
    if (!visible || !proposal) return;
    setCages(String(proposal.cages)); setPrice(String(proposal.pricePerKg));
    setPickup(proposal.pickupDate < earliest ? earliest : proposal.pickupDate); setNote(""); setError("");
  }, [visible, proposal, earliest]);
  const save = async () => {
    if (lock.current || !proposal) return;
    const count = wholeCages(cages); const perKg = wholePrice(price);
    if (count === null) { setError("Số lồng phải là số nguyên lớn hơn 0."); return; }
    if (perKg === null) { setError("Nhập giá mỗi kg bằng số đồng lớn hơn 0."); return; }
    if (pickupDateError(pickup)) { setError(pickupDateError(pickup)); return; }
    if (pickup < earliest) { setError(`Ngày nhận không được trước ngày HTX thu hoạch ${date(earliest)}.`); return; }
    if (count === proposal.cages && perKg === proposal.pricePerKg && pickup === proposal.pickupDate) { setError("Điều kiện này giống đề xuất của HTX: bấm Đồng ý thay vì gửi lại."); return; }
    lock.current = true; setBusy(true); setError("");
    try { onSaved(await counterProposal(row, { cages: count, pricePerKg: perKg, pickupDate: pickup, note: note.trim() })); }
    catch (e) { setError(errorText(e)); } finally { lock.current = false; setBusy(false); }
  };
  return <Sheet visible={visible} onClose={() => { if (!busy) onClose(); }} autoHeight mask handler title="Gửi lại điều chỉnh">
    <div className="sheet-form form">
      <p>{row.productName}: sửa số lồng, giá hoặc ngày nhận rồi gửi lại cho HTX.</p>
      <Input label="Số lồng (bắt buộc)" inputMode="numeric" value={cages} disabled={busy} onChange={e => setCages(e.target.value)} />
      <Input label="Giá mỗi kg, đồng (bắt buộc)" inputMode="numeric" value={price} disabled={busy} onChange={e => setPrice(e.target.value)} />
      <EstimateHint estimate={estimateOf(cages, row.estimate?.kgPerCage, price)} kgPerCage={row.estimate?.kgPerCage} />
      <DateField label="Ngày nhận hàng (bắt buộc)" value={pickup} disabled={busy} onChange={setPickup} />
      <Input.TextArea label="Lời nhắn cho HTX (không bắt buộc)" value={note} maxLength={500} showCount disabled={busy} onChange={e => setNote(e.target.value)} />
      <FormError text={error} />
      <div className="sheet-actions">
        <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save()}>Gửi lại cho HTX</Button>
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onClose}>Không, quay lại</Button>
      </div>
    </div>
  </Sheet>;
}
