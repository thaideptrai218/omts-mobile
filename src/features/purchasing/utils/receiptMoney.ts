/** Còn phải trả của một phiếu hoàn tất: phải trả (đã trừ giảm giá) − trả hàng − phần tiền trả đã tính vào phiếu, không âm. */
export function receiptRemaining(receipt: { payable: number; returned: number; paid: number }): number {
  return Math.max(0, receipt.payable - receipt.returned - receipt.paid);
}

/** Làm tròn tiền mua hàng tới đồng, nửa đồng làm tròn lên (BR-PURCHASE-02); số tiền ở đây không âm. */
const roundHalfUp = (amount: number) => Math.round(amount);

/** Thành tiền một dòng: số lượng × (đơn giá − giảm mỗi đơn vị), làm tròn tới đồng; 0 khi chưa có số lượng hoặc đơn giá. */
export function receiptLineAmount(quantity: number | null, unitPrice: number | null, discount: number): number {
  if (quantity === null || unitPrice === null) return 0;
  return roundHalfUp(quantity * Math.max(0, unitPrice - discount));
}

/**
 * Thuế GTGT mua vào của từng dòng như máy chủ tính (`PurchaseMoney.LineVat`): thành tiền của dòng trừ phần giảm giá cả phiếu chia
 * theo thành tiền, nhân thuế suất, làm tròn tới đồng. `percent` null là không chịu thuế (KCT) hoặc dòng chưa có thuế suất.
 */
export function receiptLineVats(lines: { amount: number; percent: number | null }[], discount: number): number[] {
  const total = lines.reduce((t, l) => t + l.amount, 0);
  return lines.map(({ amount, percent }) =>
    !percent || amount <= 0 || total <= 0 ? 0 : roundHalfUp((amount * (total - discount) * percent) / (total * 100)),
  );
}

/** Tiền hàng, thuế GTGT và phải trả của một phiếu: phải trả = tiền hàng − giảm giá cả phiếu + thuế GTGT (`ReceiptFigures.Payable`). */
export function receiptFigures(lines: { amount: number; percent: number | null }[], discount: number) {
  const total = lines.reduce((t, l) => t + l.amount, 0);
  const vat = receiptLineVats(lines, discount).reduce((t, v) => t + v, 0);
  return { total, vat, payable: total - discount + vat };
}
