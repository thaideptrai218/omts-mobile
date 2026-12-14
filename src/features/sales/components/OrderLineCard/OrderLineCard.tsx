import type { OrderDraftLine } from "@/features/sales/models/SalesOrder";
import type { OrderProduct } from "@/features/sales/models/SalesProduct";
import { Button, Select } from "zmp-ui";

import { Actions } from "@/components/Actions/Actions";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { lineFacts, priceUnitName, savedPart, withProduct } from "@/features/sales/utils/orderForm";
import { money, num } from "@/utils/format";

/**
 * Một dòng hàng của form tạo đơn: sản phẩm, đơn vị (Lồng, kg...), số lượng và đơn giá theo đơn vị đó. Chọn sản phẩm hoặc đổi đơn vị thì
 * đơn giá về giá niêm yết; sửa giá khác bảng giá thì người không phải Chủ HTX sẽ được hỏi Chủ HTX đã đồng ý chưa khi lưu.
 */
export default function OrderLineCard({ index, line, products, owner, disabled, canRemove, onChange, onRemove }: {
  index: number;
  line: OrderDraftLine;
  products: readonly OrderProduct[];
  owner: boolean;
  disabled?: boolean;
  canRemove: boolean;
  onChange: (line: OrderDraftLine) => void;
  onRemove: () => void;
}) {
  const n = index + 1;
  const f = lineFacts(line, products);
  const unitName = f.unit?.name ?? "";
  const priceUnit = priceUnitName(f.unit);
  // Dòng đã giao một phần: giữ sản phẩm và đơn vị, chỉ đổi số lượng và giá.
  const saved = savedPart(line), delivered = saved?.delivered ?? 0, fixed = disabled || delivered > 0;
  const changedPrice = f.listPrice !== null && f.unitPrice !== null && f.unitPrice !== f.listPrice;
  return (
    <div className="line-item card">
      <div className="line-item__head"><span>Dòng {n}</span></div>
      <Select label="Sản phẩm (bắt buộc)" placeholder="Chọn sản phẩm" value={line.productId || undefined} closeOnSelect disabled={fixed}
        onChange={(v) => { const product = products.find((p) => p.id === String(v)); if (product) onChange(withProduct(line, product)); }}>
        {products.map((p) => <Select.Option key={p.id} value={p.id} title={`${p.name} (${p.code})`} />)}
      </Select>
      {f.product && f.product.units.length > 1 && (
        <Select label="Đơn vị" value={line.unitId || undefined} closeOnSelect disabled={fixed}
          onChange={(v) => { const unit = f.product?.units.find((u) => u.unitId === String(v)); if (f.product && unit) onChange(withProduct(line, f.product, unit)); }}>
          {f.product.units.map((u) => <Select.Option key={u.unitId} value={u.unitId} title={u.isBase ? u.name : `${u.name} (${u.estimatedCage ? "khoảng " : ""}${num(u.factor, "kg")})`} />)}
        </Select>
      )}
      <NumberInput decimal label={`Số lượng${unitName ? ` (${unitName})` : ""} (bắt buộc)`} value={line.quantity} disabled={disabled} onChange={(quantity) => onChange({ ...line, quantity })} />
      {delivered > 0 && <p className="form__hint">Đã giao {num(delivered, saved?.unitName)}, nên không bỏ dòng hay đổi sản phẩm được.</p>}
      {f.unit?.estimatedCage && f.sold !== null && <p className="form__hint">Khoảng {num(f.sold, "kg")} ({num(f.unit.factor, "kg")} mỗi lồng). Kg bán thật cân ở cảng.</p>}
      <NumberInput label={`Đơn giá (đồng${priceUnit ? ` mỗi ${priceUnit}` : ""}, chưa thuế)`} value={line.unitPrice} disabled={disabled} onChange={(unitPrice) => onChange({ ...line, unitPrice })}
        helperText={changedPrice ? `Giá niêm yết ${money(f.listPrice)}.${owner ? "" : " Giá khác cần Chủ HTX đồng ý."}` : undefined} />
      {f.amount > 0 && <p className="form__hint">Thành tiền {money(f.amount)}{f.vat > 0 ? ` · thuế GTGT${f.vatName ? ` ${f.vatName}` : ""} ${money(f.vat)}` : ""}</p>}
      {canRemove && delivered === 0 && (
        <Actions>
          <Button fullWidth variant="secondary" type="danger" size="large" disabled={disabled} onClick={onRemove}>Bỏ dòng {n}</Button>
        </Actions>
      )}
    </div>
  );
}
