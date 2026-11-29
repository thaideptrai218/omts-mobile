import type { PurchaseRequest } from "@/features/sales/models/PurchaseRequest";
import { useEffect, useRef, useState } from "react";
import { Button, Input, Sheet } from "zmp-ui";
import FormError from "@/components/FormError/FormError";
import { proposePurchaseRequest, wholeCages, wholePrice } from "@/features/sales/services/salesService";
import { errorText } from "@/utils/errorText";
import { num } from "@/utils/format";

/**
 * Chủ HTX đề xuất số lồng (không quá số đặt mua) và giá mỗi lồng khác (quyết định 29/11/2026), trước khi lập kế hoạch thu hoạch.
 * Thương lái đồng ý thì điều kiện mới có hiệu lực; từ chối thì yêu cầu bị hủy.
 */
export default function ProposeTermsSheet({ row, visible, onClose, onSaved }: { row: PurchaseRequest; visible: boolean; onClose: () => void; onSaved: (row: PurchaseRequest) => void }) {
  const [cages, setCages] = useState(""); const [price, setPrice] = useState(""); const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false); const lock = useRef(false); const [error, setError] = useState("");
  useEffect(() => {
    if (!visible) return;
    setCages(String(row.agreedCages)); setPrice(row.agreedPricePerCage != null ? String(row.agreedPricePerCage) : ""); setNote(""); setError("");
  }, [visible, row]);
  const save = async () => {
    if (lock.current) return;
    const count = wholeCages(cages); const perCage = wholePrice(price);
    if (count === null || count > row.requestedCages) { setError(`Số lồng đề xuất phải là số nguyên từ 1 đến ${num(row.requestedCages, "lồng")} đặt mua.`); return; }
    if (perCage === null) { setError("Nhập giá mỗi lồng bằng số đồng lớn hơn 0."); return; }
    if (count === row.agreedCages && perCage === row.agreedPricePerCage) { setError("Đề xuất cần khác số lồng hoặc giá hiện tại."); return; }
    lock.current = true; setBusy(true); setError("");
    try { onSaved(await proposePurchaseRequest(row, { cages: count, pricePerCage: perCage, note: note.trim() })); }
    catch (e) { setError(errorText(e)); } finally { lock.current = false; setBusy(false); }
  };
  return <Sheet visible={visible} onClose={() => { if (!busy) onClose(); }} autoHeight mask handler title="Đề xuất điều chỉnh">
    <div className="sheet-form form">
      <p>{row.customer.name} · {row.productName} · đặt {num(row.requestedCages, "lồng")}</p>
      <Input label="Số lồng đề xuất (bắt buộc)" inputMode="numeric" value={cages} disabled={busy} onChange={e => setCages(e.target.value)} />
      <Input label="Giá mỗi lồng đề xuất, đồng (bắt buộc)" inputMode="numeric" value={price} disabled={busy} onChange={e => setPrice(e.target.value)} />
      <Input.TextArea label="Lời nhắn cho thương lái (không bắt buộc)" value={note} maxLength={500} showCount disabled={busy} onChange={e => setNote(e.target.value)} />
      <p className="form__hint">Thương lái đồng ý thì điều kiện mới có hiệu lực; thương lái từ chối thì yêu cầu bị hủy.</p>
      <FormError text={error} />
      <div className="sheet-actions">
        <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save()}>Gửi đề xuất</Button>
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onClose}>Không, quay lại</Button>
      </div>
    </div>
  </Sheet>;
}
