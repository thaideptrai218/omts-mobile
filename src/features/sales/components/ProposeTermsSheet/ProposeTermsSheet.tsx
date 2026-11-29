import type { PurchaseRequest } from "@/features/sales/models/PurchaseRequest";
import { useEffect, useRef, useState } from "react";
import { Button, Input, Sheet } from "zmp-ui";
import DateField from "@/components/DateField/DateField";
import FormError from "@/components/FormError/FormError";
import { EstimateHint } from "@/features/sales/components/PurchaseRequest/PurchaseRequest";
import { estimateOf, pickupDateError, proposePurchaseRequest, wholeCages, wholePrice } from "@/features/sales/services/salesService";
import { errorText } from "@/utils/errorText";
import { date, num, todayIso } from "@/utils/format";

/**
 * Chủ HTX gửi điều chỉnh cho thương lái (quyết định 29/11/2026), cả khi đã lập kế hoạch: kế hoạch không đủ người cho số lồng đó, hoặc muốn đổi giá, ngày nhận.
 * Số lồng không quá số đang đặt, giá mỗi kg, ngày nhận không trước ngày làm của kế hoạch. Thương lái đồng ý, gửi lại điều chỉnh, hoặc từ chối (yêu cầu bị hủy).
 */
export default function ProposeTermsSheet({ row, visible, onClose, onSaved }: { row: PurchaseRequest; visible: boolean; onClose: () => void; onSaved: (row: PurchaseRequest) => void }) {
  const [cages, setCages] = useState(""); const [price, setPrice] = useState(""); const [pickup, setPickup] = useState(todayIso); const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false); const lock = useRef(false); const [error, setError] = useState("");
  const current = row.agreedPickupDate ?? row.pickupDate;
  const earliest = row.workPlan && row.workPlan.workDate > todayIso() ? row.workPlan.workDate : todayIso();
  useEffect(() => {
    if (!visible) return;
    setCages(String(row.agreedCages)); setPrice(row.agreedPricePerKg != null ? String(row.agreedPricePerKg) : "");
    setPickup(current < earliest ? earliest : current); setNote(""); setError("");
  }, [visible, row, current, earliest]);
  const save = async () => {
    if (lock.current) return;
    const count = wholeCages(cages); const perKg = wholePrice(price);
    if (count === null || count > row.requestedCages) { setError(`Số lồng đề xuất phải là số nguyên từ 1 đến ${num(row.requestedCages, "lồng")} đang đặt.`); return; }
    if (perKg === null) { setError("Nhập giá mỗi kg bằng số đồng lớn hơn 0."); return; }
    if (pickupDateError(pickup)) { setError(pickupDateError(pickup)); return; }
    if (row.workPlan && pickup < row.workPlan.workDate) { setError(`Ngày nhận không được trước ngày thu hoạch ${date(row.workPlan.workDate)}.`); return; }
    if (count === row.agreedCages && perKg === row.agreedPricePerKg && pickup === current) { setError("Điều chỉnh cần khác số lồng, giá hoặc ngày nhận hiện tại."); return; }
    lock.current = true; setBusy(true); setError("");
    try { onSaved(await proposePurchaseRequest(row, { cages: count, pricePerKg: perKg, pickupDate: pickup, note: note.trim() })); }
    catch (e) { setError(errorText(e)); } finally { lock.current = false; setBusy(false); }
  };
  return <Sheet visible={visible} onClose={() => { if (!busy) onClose(); }} autoHeight mask handler title="Gửi điều chỉnh cho thương lái">
    <div className="sheet-form form">
      <p>{row.customer.name} · {row.productName} · đang đặt {num(row.requestedCages, "lồng")}</p>
      {row.workPlan && !row.workPlan.staffed && <p className="form__hint">Kế hoạch thu hoạch chưa đủ người: có thể giảm số lồng cho vừa số người.</p>}
      <Input label="Số lồng (bắt buộc)" inputMode="numeric" value={cages} disabled={busy} onChange={e => setCages(e.target.value)} />
      <Input label="Giá mỗi kg, đồng (bắt buộc)" inputMode="numeric" value={price} disabled={busy} onChange={e => setPrice(e.target.value)} />
      <EstimateHint estimate={estimateOf(cages, row.estimate?.kgPerCage, price)} kgPerCage={row.estimate?.kgPerCage} />
      <DateField label="Ngày nhận hàng (bắt buộc)" value={pickup} disabled={busy} onChange={setPickup} />
      <Input.TextArea label="Lời nhắn cho thương lái (không bắt buộc)" value={note} maxLength={500} showCount disabled={busy} onChange={e => setNote(e.target.value)} />
      <p className="form__hint">Thương lái đồng ý, gửi lại điều chỉnh khác, hoặc từ chối thì yêu cầu bị hủy.</p>
      <FormError text={error} />
      <div className="sheet-actions">
        <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save()}>Gửi điều chỉnh</Button>
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onClose}>Không, quay lại</Button>
      </div>
    </div>
  </Sheet>;
}
