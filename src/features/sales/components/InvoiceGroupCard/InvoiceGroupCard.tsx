import type { InvoiceLineDraft, InvoiceLineGroup } from "@/features/sales/models/InvoiceEditor";
import { Button } from "zmp-ui";

import { NumberInput } from "@/components/NumberInput/NumberInput";
import { countsInKg, isActive, isSheetLine, lineKg, lineMoney, lineQuantity, sellWholeLot, withQuantity } from "@/features/sales/utils/invoiceEditor";
import { lineVat } from "@/features/sales/utils/orderForm";
import { money, num, parseNumber } from "@/utils/format";

/**
 * Một hàng của hóa đơn: đơn đặt bao nhiêu, lấy từ lô hoặc phiếu cân nào, số kg cân và đơn giá. Hàng lấy từ nhiều lô thì mỗi lô một ô số.
 * Để trống số là không giao lần này.
 */
export function InvoiceGroupCard({ group, kgLeft, owner, disabled, onChange, onPickLot, onDropLot, onRemove }: {
  group: InvoiceLineGroup;
  /** Kg còn lấy được cho một dòng; null khi không biết. */
  kgLeft: (line: InvoiceLineDraft) => number | null;
  owner: boolean;
  disabled: boolean;
  onChange: (lines: InvoiceLineDraft[]) => void;
  onPickLot?: () => void;
  onDropLot: (key: string) => void;
  /** Bỏ hàng thêm ngoài đơn; hàng của đơn thì để trống số là đủ. */
  onRemove?: () => void;
}) {
  const first = group.lines[0];
  const active = group.lines.filter(isActive);
  const placed = group.lines.filter((line) => line.lotId);
  const waiting = active.find((line) => !line.lotId);
  const amount = active.reduce((sum, line) => sum + lineMoney(line), 0);
  const vat = active.reduce((sum, line) => sum + lineVat(lineMoney(line), line.vatPercent), 0);
  const taking = active.reduce((sum, line) => sum + (lineQuantity(line) ?? 0), 0);
  const change = (next: InvoiceLineDraft) => onChange(group.lines.map((line) => (line.key === next.key ? next : line)));
  const price = parseNumber(first.unitPrice);
  const changedPrice = first.referencePrice !== null && price !== null && price !== first.referencePrice;
  return (
    <div className="line-item card">
      <div className="line-item__head"><span>{first.productName}</span></div>
      {first.ordered !== null && <p className="form__hint">
        Đơn đặt {num(first.ordered, first.unitName)}{first.delivered ? `, đã giao ${num(first.delivered, first.unitName)}` : ""}. Lần này giao {num(taking, first.unitName)}.
      </p>}
      {placed.map((line) => <LotLine key={line.key} line={line} left={kgLeft(line)} disabled={disabled} onChange={change} onDrop={() => onDropLot(line.key)} />)}
      {waiting && <>
        <p className="form__hint">Chưa chọn lô cho {num(lineQuantity(waiting), waiting.unitName)} còn phải giao.</p>
        <Button fullWidth size="large" variant="tertiary" disabled={disabled} onClick={() => onDropLot(waiting.key)}>Không giao lần này</Button>
      </>}
      {onPickLot && <Button fullWidth size="large" variant="secondary" disabled={disabled} onClick={onPickLot}>{placed.length ? "Lấy thêm từ lô khác" : "Chọn lô hoặc phiếu cân"}</Button>}
      <NumberInput label={`Đơn giá (đồng mỗi ${first.unitName}, chưa thuế)`} value={first.unitPrice} disabled={disabled} onChange={(unitPrice) => onChange(group.lines.map((line) => ({ ...line, unitPrice })))}
        helperText={changedPrice ? `Giá gốc ${money(first.referencePrice)}.${owner ? "" : " Giá khác cần Chủ HTX đồng ý."}` : undefined} />
      {amount > 0 && <p className="form__hint">Thành tiền {money(amount)}{vat > 0 ? ` · thuế GTGT${first.vatName ? ` ${first.vatName}` : ""} ${money(vat)}` : ""}</p>}
      {onRemove && <Button fullWidth size="large" variant="secondary" type="danger" disabled={disabled} onClick={onRemove}>Bỏ hàng này</Button>}
    </div>
  );
}

/** Phần lấy từ một lô (nhập số cân) hoặc một phiếu cân (số của phiếu, không sửa). */
function LotLine({ line, left, disabled, onChange, onDrop }: { line: InvoiceLineDraft; left: number | null; disabled: boolean; onChange: (line: InvoiceLineDraft) => void; onDrop: () => void }) {
  const kg = lineKg(line);
  return (
    <div className="card form">
      <p className="weighing-lot__title">{isSheetLine(line) ? `Phiếu cân ${line.sheetCode}` : `Lô ${line.lotCode}`}</p>
      {isSheetLine(line) ? <p>{num(kg, "kg")}{countsInKg(line) ? "" : ` (${num(lineQuantity(line), line.unitName)})`}, theo phiếu cân.</p> : <>
        {!countsInKg(line) && <NumberInput decimal label={`Số ${line.unitName}`} value={line.quantity} disabled={disabled} onChange={(value) => onChange(withQuantity(line, value))} />}
        <NumberInput decimal label="Số kg cân" value={line.kg} disabled={disabled} onChange={(value) => onChange(countsInKg(line) ? withQuantity(line, value) : { ...line, kg: value })}
          helperText={left === null ? undefined : `Lô còn ${num(left, "kg")}`} />
        {left !== null && left > 0 && kg !== left && <Button fullWidth size="large" variant="tertiary" disabled={disabled} onClick={() => onChange(sellWholeLot(line, left))}>Lấy hết {num(left, "kg")} của lô</Button>}
      </>}
      <Button fullWidth size="large" variant="tertiary" type="danger" disabled={disabled} onClick={onDrop}>{isSheetLine(line) ? "Bỏ phiếu cân này" : "Bỏ lô này"}</Button>
    </div>
  );
}
