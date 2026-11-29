import type { PurchaseRequest } from "@/features/sales/models/PurchaseRequest";
import { useEffect, useRef, useState } from "react";
import { Button, Input, Select, Sheet } from "zmp-ui";
import DateField from "@/components/DateField/DateField";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { EstimateHint } from "@/features/sales/components/PurchaseRequest/PurchaseRequest";
import { listCustomers } from "@/features/customers/services/customerService";
import { estimateOf, listSalesProducts, newPurchaseDraft, recordCustomerPurchaseRequest, validatePurchaseDraft } from "@/features/sales/services/salesService";
import { useLoad } from "@/hooks/useLoad";
import { errorText } from "@/utils/errorText";

/**
 * Chủ HTX lập yêu cầu mua thay khách gọi điện hoặc đến tận nơi (OMTS-223): chọn hồ sơ khách hàng đang dùng, sản phẩm, số lồng, giá mỗi
 * kg đã thỏa thuận và ngày nhận. Yêu cầu đi tiếp như yêu cầu thương lái gửi trong app: lập kế hoạch thu hoạch, đủ người rồi nhận đơn.
 */
export default function RecordRequestSheet({ visible, onClose, onSaved }: { visible: boolean; onClose: () => void; onSaved: (request: PurchaseRequest) => void }) {
  const [search, setSearch] = useState(""); const [customerId, setCustomerId] = useState("");
  const [draft, setDraft] = useState(newPurchaseDraft);
  const [busy, setBusy] = useState(false); const lock = useRef(false); const [error, setError] = useState("");
  const customers = useLoad(() => visible ? listCustomers({ search: search.trim() || undefined, status: "InUse", pageSize: 50 }) : Promise.resolve(null), [visible, search]);
  const products = useLoad(() => visible ? listSalesProducts() : Promise.resolve([]), [visible]);
  // Mỗi lần mở là một yêu cầu mới: mã chống gửi trùng mới, ô trống.
  useEffect(() => { if (visible) { setDraft(newPurchaseDraft()); setCustomerId(""); setSearch(""); setError(""); } }, [visible]);
  const save = async () => {
    if (lock.current) return;
    if (!customerId) { setError("Chọn khách hàng."); return; }
    const invalid = validatePurchaseDraft(draft, products.data ?? []);
    if (invalid) { setError(invalid); return; }
    lock.current = true; setBusy(true); setError("");
    try { onSaved((await recordCustomerPurchaseRequest({ ...draft, customerId })).request); }
    catch (e) { setError(errorText(e)); } finally { lock.current = false; setBusy(false); }
  };
  const set = (patch: Partial<typeof draft>) => setDraft(current => ({ ...current, ...patch }));
  const kgPerCage = products.data?.find(p => p.id === draft.productId)?.kgPerCage;
  return <Sheet visible={visible} onClose={() => { if (!busy) onClose(); }} autoHeight mask handler title="Thêm đơn mới">
    <div className="sheet-form form">
      <p className="form__hint">Khách gọi điện hoặc đến tận nơi: chọn hồ sơ khách hàng (thêm hồ sơ mới ở mục Khách hàng), rồi ghi số lồng và giá mỗi kg đã thỏa thuận.</p>
      <Input label="Tìm khách hàng theo tên, mã, số điện thoại" value={search} disabled={busy} onChange={e => setSearch(e.target.value)} />
      <Loadable data={customers.data} error={customers.error} reload={() => void customers.reload()}>{page => page && page.items.length
        ? <Select label="Khách hàng (bắt buộc)" placeholder="Chọn khách hàng" value={customerId} disabled={busy} closeOnSelect onChange={v => setCustomerId(String(v))}>
          {page.items.map(c => <Select.Option key={c.id} value={c.id} title={`${c.name}${c.phoneNumber ? ` · ${c.phoneNumber}` : ""}`} />)}
        </Select>
        : <p className="form__hint">Không có khách hàng đang dùng khớp với từ tìm.</p>}</Loadable>
      <Loadable data={products.data} error={products.error} reload={() => void products.reload()}>{items =>
        <Select label="Sản phẩm (bắt buộc)" placeholder="Chọn sản phẩm" value={draft.productId} disabled={busy} closeOnSelect onChange={v => set({ productId: String(v) })}>
          {items.filter(p => p.availableForPurchase).map(p => <Select.Option key={p.id} value={p.id} title={p.name} />)}
        </Select>}</Loadable>
      <Input label="Số lồng (bắt buộc)" inputMode="numeric" value={draft.cages} disabled={busy} onChange={e => set({ cages: e.target.value })} />
      <Input label="Giá mỗi kg, đồng (bắt buộc)" inputMode="numeric" value={draft.pricePerKg} disabled={busy} onChange={e => set({ pricePerKg: e.target.value })} />
      <EstimateHint estimate={estimateOf(draft.cages, kgPerCage, draft.pricePerKg)} kgPerCage={kgPerCage} />
      <DateField label="Ngày nhận hàng (bắt buộc)" value={draft.pickupDate} disabled={busy} onChange={value => set({ pickupDate: value })} />
      <Input.TextArea label="Ghi chú (không bắt buộc)" value={draft.note} maxLength={500} showCount disabled={busy} onChange={e => set({ note: e.target.value })} />
      <FormError text={error} />
      <div className="sheet-actions">
        <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save()}>Lưu yêu cầu</Button>
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onClose}>Không, quay lại</Button>
      </div>
    </div>
  </Sheet>;
}
