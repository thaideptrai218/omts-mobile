import type {
  CreateInvoiceBody, InvoiceAnswers, InvoiceForm, InvoiceLineBody, InvoiceLineDraft, InvoiceLineGroup, InvoiceProposal, InvoiceProposalLine, InvoiceTotals, LotForSale, OrderSheet,
  UpdateInvoiceBody,
} from "@/features/sales/models/InvoiceEditor";
import type { SalesInvoice } from "@/features/sales/models/SalesInvoice";
import type { SalesOrderView } from "@/features/sales/models/SalesOrder";
import type { OrderProduct } from "@/features/sales/models/SalesProduct";
import { lineAmount, lineVat, listPriceOf, orderPrice, orderQuantity } from "@/features/sales/utils/orderForm";
import { num, parseNumber } from "@/utils/format";

/**
 * Quy tắc thuần của form hóa đơn bán, giống form "Xử lý đặt hàng" của bản web: mỗi hàng của đơn lấy từ một hay nhiều lô đã cân (hoặc phiếu cân của đơn), số kg cân là
 * số thật, tiền tạm tính và thân gửi lên. Máy chủ tính lại mọi số khi lưu.
 */

export const INVOICE_LIMITS = { note: 1000, reason: 500 } as const;

/** Tới gam: kg và số lượng có tối đa 3 chữ số thập phân. */
const gram = (value: number) => Math.round(value * 1000) / 1000;

export const isSheetLine = (line: Pick<InvoiceLineDraft, "sheetId">) => !!line.sheetId;
/** Dòng tính theo kg: số lượng chính là số kg cân. */
export const countsInKg = (line: Pick<InvoiceLineDraft, "factor">) => line.factor === 1;

/** Số kg cân của dòng: lớn hơn 0, tối đa 3 chữ số thập phân; sai thì null. */
export const lineKg = (line: Pick<InvoiceLineDraft, "kg">) => orderQuantity(line.kg);
/** Số lượng theo đơn vị của dòng; sai thì null. */
export const lineQuantity = (line: InvoiceLineDraft) => orderQuantity(countsInKg(line) ? line.kg : line.quantity);
/** Dòng có nhập số thì vào hóa đơn; dòng của đơn để trống (không giao lần này) thì bỏ qua. */
export const isActive = (line: InvoiceLineDraft) => (countsInKg(line) ? line.kg : line.quantity).trim() !== "";

/** Thành tiền của dòng, chưa thuế; chưa đủ số thì 0. */
export function lineMoney(line: InvoiceLineDraft): number {
  const quantity = lineQuantity(line), price = orderPrice(line.unitPrice);
  return quantity !== null && price !== null ? lineAmount(quantity, price) : 0;
}

/** Số kg mà một số lượng theo đơn vị khác nặng chừng đó (một lồng bao nhiêu kg); "" khi chưa có số lượng. */
const kgOf = (quantity: string, factor: number): string => {
  const n = orderQuantity(quantity);
  return n === null ? "" : num(gram(n * factor));
};

/** Gõ số lượng của dòng tính theo lồng: kg theo số lượng, trừ khi người dùng đã sửa kg theo cân. Dòng phiếu cân không đổi. */
export function withQuantity(line: InvoiceLineDraft, quantity: string): InvoiceLineDraft {
  if (isSheetLine(line)) return line;
  if (countsInKg(line)) return { ...line, quantity, kg: quantity };
  const estimated = !line.kg.trim() || line.kg === kgOf(line.quantity, line.factor);
  return { ...line, quantity, kg: estimated ? kgOf(quantity, line.factor) : line.kg };
}

/** Số lượng theo đơn vị mà số kg cho phép, làm tròn xuống để không vượt số kg. */
const quantityForKg = (kg: number, factor: number) => Math.floor((kg / (factor || 1)) * 1000 + 1e-6) / 1000;

const takeKey = (lotId: string, productId: string) => `${lotId}|${productId}`;

/** Kg tự do của sản phẩm còn trên lô (đã trừ phần giữ cho phiếu cân của đơn khác); null khi lô không có trong danh sách bán. */
export function lotKgLeft(lot: LotForSale | undefined, productId: string): number | null {
  if (!lot) return null;
  if (!lot.products?.length) return lot.freeKg ?? lot.remainingKg;
  const own = lot.products.find((p) => p.productId === productId);
  return own ? own.freeKg ?? own.remainingKg : 0;
}

/** Kg mà hóa đơn đang sửa đã lấy của từng lô: khi sửa được lấy lại. Dòng phiếu cân không lấy từ tồn tự do nên không tính. */
export function savedTakes(lines: readonly InvoiceLineDraft[]): ReadonlyMap<string, number> {
  const taken = new Map<string, number>();
  for (const line of lines) {
    if (!line.lineId || !line.lotId || isSheetLine(line)) continue;
    const key = takeKey(line.lotId, line.productId);
    taken.set(key, (taken.get(key) ?? 0) + (lineKg(line) ?? 0));
  }
  return taken;
}

/** Kg còn lấy được cho một dòng: tồn tự do của lô, cộng phần hóa đơn đang sửa đã giữ, trừ các dòng khác; null với dòng phiếu cân hoặc lô lạ. */
export function kgLeftForLine(line: InvoiceLineDraft, lines: readonly InvoiceLineDraft[], lots: readonly LotForSale[], saved: ReadonlyMap<string, number>): number | null {
  if (isSheetLine(line) || !line.lotId) return null;
  const left = lotKgLeft(lots.find((lot) => lot.id === line.lotId), line.productId);
  if (left === null) return null;
  const key = takeKey(line.lotId, line.productId);
  const others = lines.filter((o) => o.key !== line.key && !isSheetLine(o) && isActive(o) && takeKey(o.lotId, o.productId) === key).reduce((sum, o) => sum + (lineKg(o) ?? 0), 0);
  return Math.max(0, gram(left + (saved.get(key) ?? 0) - others));
}

/** Các dòng của hóa đơn gom theo hàng, theo thứ tự xuất hiện. */
export function groupLines(lines: readonly InvoiceLineDraft[]): InvoiceLineGroup[] {
  const groups = new Map<string, InvoiceLineGroup>();
  for (const line of lines) {
    const key = line.orderLineId ? `order:${line.orderLineId}` : `product:${line.productId}:${line.unitId ?? "kg"}`;
    const group = groups.get(key) ?? { key, lines: [] };
    group.lines.push(line);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** Phần đơn còn cần của hàng này sau khi trừ đã giao và các dòng khác; undefined với hàng ngoài đơn. */
function stillNeeded(group: InvoiceLineGroup, exceptKey: string): number | undefined {
  const { ordered, delivered } = group.lines[0];
  if (ordered === null) return undefined;
  const others = group.lines.filter((line) => line.key !== exceptKey && isActive(line)).reduce((sum, line) => sum + (lineQuantity(line) ?? 0), 0);
  return Math.max(0, gram(ordered - (delivered ?? 0) - others));
}

/** Điền số vào dòng vừa chọn lô: số đang gõ, không thì phần đơn còn cần, không thì hết lô; không quá số lô còn. */
function filled(line: InvoiceLineDraft, available: number, need: number | undefined): InvoiceLineDraft {
  const most = quantityForKg(available, line.factor);
  if (!(most > 0)) return line;
  const typed = lineQuantity(line);
  const quantity = Math.min(typed ?? (need && need > 0 ? need : most), most);
  const text = num(quantity);
  return countsInKg(line) ? { ...line, quantity: text, kg: text } : { ...line, quantity: text, kg: num(gram(quantity * line.factor)) };
}

/** Lấy hàng từ một lô: dòng chưa có lô nhận lô, không thì thêm một dòng cùng hàng. Lô đã lấy rồi thì giữ nguyên. */
export function takeLot(lines: readonly InvoiceLineDraft[], groupKey: string, lot: LotForSale, key: string, saved: ReadonlyMap<string, number>, lots: readonly LotForSale[]): InvoiceLineDraft[] {
  const group = groupLines(lines).find((g) => g.key === groupKey);
  if (!group || group.lines.some((line) => line.lotId === lot.id && !isSheetLine(line))) return [...lines];
  const blank = group.lines.find((line) => !line.lotId);
  const base: InvoiceLineDraft = blank ?? { ...group.lines[0], key, lineId: null, quantity: "", kg: "", sheetId: null, sheetCode: null };
  const onLot = { ...base, lotId: lot.id, lotCode: lot.lotCode };
  const next = filled(onLot, kgLeftForLine(onLot, lines, lots, saved) ?? 0, stillNeeded(group, base.key));
  return blank ? lines.map((line) => (line.key === blank.key ? next : line)) : [...lines, next];
}

/** Kg của một sản phẩm trên phiếu cân; phiếu của lô cũ không tách sản phẩm thì cả phiếu. */
export function sheetKgOf(sheet: Pick<OrderSheet, "products" | "weighedKg">, productId: string): number {
  if (!sheet.products.length) return sheet.weighedKg ?? 0;
  return sheet.products.find((p) => p.productId === productId)?.kg ?? 0;
}

/** Lấy hàng từ một phiếu cân của đơn: kg của dòng là kg của phiếu, số lượng theo đơn vị tính ra từ kg. */
export function takeSheet(lines: readonly InvoiceLineDraft[], groupKey: string, sheet: OrderSheet, key: string): InvoiceLineDraft[] {
  const group = groupLines(lines).find((g) => g.key === groupKey);
  if (!group) return [...lines];
  const productId = group.lines[0].productId, kg = sheetKgOf(sheet, productId);
  if (!(kg > 0) || lines.some((line) => line.sheetId === sheet.sheetId && line.productId === productId)) return [...lines];
  const blank = group.lines.find((line) => !line.lotId);
  const base = blank ?? { ...group.lines[0], key, lineId: null };
  const next: InvoiceLineDraft = {
    ...base, lotId: sheet.lotId, lotCode: sheet.lotCode, sheetId: sheet.sheetId, sheetCode: sheet.sheetCode, kg: num(kg), quantity: num(countsInKg(base) ? kg : gram(kg / (base.factor || 1))),
  };
  return blank ? lines.map((line) => (line.key === blank.key ? next : line)) : [...lines, next];
}

/** Bỏ lô khỏi dòng: hàng còn lô khác thì bỏ hẳn dòng, hàng chỉ có một lô thì giữ dòng trống. */
export function dropLot(lines: readonly InvoiceLineDraft[], key: string): InvoiceLineDraft[] {
  const group = groupLines(lines).find((g) => g.lines.some((line) => line.key === key));
  if (group && group.lines.length > 1) return lines.filter((line) => line.key !== key);
  return lines.map((line) => (line.key === key ? { ...line, lotId: "", lotCode: "", sheetId: null, sheetCode: null, quantity: "", kg: "" } : line));
}

/** Lấy hết số kg lô còn cho dòng. */
export function sellWholeLot(line: InvoiceLineDraft, lotKg: number): InvoiceLineDraft {
  if (isSheetLine(line) || !(lotKg > 0)) return line;
  return countsInKg(line) ? { ...line, quantity: num(lotKg), kg: num(lotKg) } : { ...line, quantity: num(quantityForKg(lotKg, line.factor)), kg: num(lotKg) };
}

/** Các lô chọn được cho một hàng: lô đã cân có sản phẩm này và còn kg, lô thu cho chính đơn này đứng đầu; lô đang chọn luôn có mặt. */
export function lotChoices(group: InvoiceLineGroup, lots: readonly LotForSale[]): LotForSale[] {
  const productId = group.lines[0].productId;
  const taken = new Set(group.lines.filter((line) => !isSheetLine(line)).map((line) => line.lotId));
  const fits = lots.filter((lot) => taken.has(lot.id) || (lotKgLeft(lot, productId) ?? 0) > 0);
  return [...fits.filter((lot) => lot.suggested), ...fits.filter((lot) => !lot.suggested)];
}

/** Phiếu cân của đơn có sản phẩm này. */
export const sheetChoices = (group: InvoiceLineGroup, sheets: readonly OrderSheet[]) => sheets.filter((sheet) => sheetKgOf(sheet, group.lines[0].productId) > 0);

/** Một dòng của hóa đơn gợi ý: phần đơn còn cần, giá của đơn, lô máy chủ gợi ý. */
function proposedLine(source: InvoiceProposalLine, key: string): InvoiceLineDraft {
  const quantity = source.quantity > 0 ? num(source.quantity) : "";
  return {
    key, lineId: null, orderLineId: source.salesOrderLineId, productId: source.productId, productName: source.productName, unitId: source.unitId, unitName: source.unitName, factor: source.factor,
    quantity, kg: source.factor === 1 ? quantity : kgOf(quantity, source.factor), lotId: source.suggestedLotId ?? "", lotCode: source.suggestedLotCode ?? "", sheetId: null, sheetCode: null,
    unitPrice: num(source.unitPrice), referencePrice: source.unitPrice, ordered: source.orderedQuantity, delivered: source.deliveredQuantity,
    vatName: source.vatRateName ?? null, vatPercent: source.vatPercent ?? null,
  };
}

/**
 * Các dòng bắt đầu của hóa đơn mới: phiếu cân đã sẵn sàng của đơn được lấy sẵn với kg của phiếu; hàng không có phiếu thì theo lô gợi ý, không quá số kg lô còn.
 * Hàng đã có phiếu cân thì bỏ lô gợi ý của nó để không tính hai lần.
 */
export function startLines(proposal: InvoiceProposal, lots: readonly LotForSale[] | null, sheets: readonly OrderSheet[], makeKey: () => string): InvoiceLineDraft[] {
  let lines = proposal.lines.map((line) => proposedLine(line, makeKey()));
  const fromSheets = new Set<string>();
  for (const sheet of sheets.filter((s) => s.canInvoice)) {
    for (const { productId } of sheet.products) {
      const group = groupLines(lines).find((g) => g.lines[0].productId === productId);
      if (!group || !(sheetKgOf(sheet, productId) > 0)) continue;
      if (!fromSheets.has(group.key)) {
        fromSheets.add(group.key);
        const own = new Set(group.lines.map((line) => line.key));
        lines = lines.map((line) => (own.has(line.key) ? { ...line, lotId: "", lotCode: "", quantity: "", kg: "" } : line));
      }
      lines = takeSheet(lines, group.key, sheet, makeKey());
    }
  }
  // Khi danh sách lô bị ẩn theo quyền, giữ lô mà API lập hóa đơn đã gợi ý; máy chủ kiểm số kg khi lưu (SALE-05).
  if (lots === null) return lines;
  const capped: InvoiceLineDraft[] = [];
  for (const line of lines) {
    if (isSheetLine(line) || !line.lotId) { capped.push(line); continue; }
    const left = kgLeftForLine(line, capped, lots, new Map());
    if (left === null || !(left > 0)) capped.push({ ...line, lotId: "", lotCode: "" });
    else if ((lineKg(line) ?? 0) > left) capped.push(filled({ ...line, quantity: "", kg: "" }, left, undefined));
    else capped.push(line);
  }
  return capped;
}

/** Các dòng của hóa đơn đang sửa; `order` để biết đơn đặt bao nhiêu và hóa đơn khác đã giao bao nhiêu. */
export function linesOfInvoice(invoice: SalesInvoice, order: Pick<SalesOrderView, "lines"> | null): InvoiceLineDraft[] {
  const own = (orderLineId: string) => invoice.lines.filter((l) => l.salesOrderLineId === orderLineId).reduce((sum, l) => sum + (l.quantity ?? l.kg), 0);
  return invoice.lines.map((line) => {
    const orderLine = order?.lines.find((l) => l.id === line.salesOrderLineId);
    return {
      key: line.id, lineId: line.id, orderLineId: line.salesOrderLineId ?? null, productId: line.productId, productName: line.productName,
      unitId: line.unit?.id ?? null, unitName: line.unit?.name ?? "kg", factor: line.unit?.factor ?? 1, quantity: num(line.quantity ?? line.kg), kg: num(line.kg),
      lotId: line.harvestLotId, lotCode: line.lotCode, sheetId: line.weighingSheetId ?? null, sheetCode: line.weighingSheetCode ?? null,
      unitPrice: num(line.unitPrice), referencePrice: line.unitPrice, ordered: orderLine?.quantity ?? null,
      delivered: orderLine ? Math.max(0, gram(orderLine.deliveredQuantity - own(orderLine.id))) : null,
      vatName: line.vatRateName ?? null, vatPercent: line.vatPercent ?? null,
    };
  });
}

/** Thêm một hàng ngoài đơn, tính theo kg, giá niêm yết. */
export function extraLine(product: OrderProduct, key: string): InvoiceLineDraft | null {
  const unit = product.units.find((u) => u.isBase) ?? product.units[0];
  if (!unit) return null;
  const price = listPriceOf(unit, product);
  return {
    key, lineId: null, orderLineId: null, productId: product.id, productName: product.name, unitId: unit.unitId, unitName: unit.name, factor: unit.factor, quantity: "", kg: "", lotId: "", lotCode: "",
    sheetId: null, sheetCode: null, unitPrice: price === null ? "" : num(price), referencePrice: price, ordered: null, delivered: null,
    vatName: product.salesVatRateName ?? null, vatPercent: product.salesVatPercent ?? null,
  };
}

/** Phần giảm giá của đơn cho hóa đơn này: theo tỷ lệ tiền hàng, không quá giảm giá của cả đơn. */
export function discountShare(proposal: Pick<InvoiceProposal, "orderDiscount" | "discountShare" | "subtotal">, subtotal: number): number {
  if (subtotal === proposal.subtotal) return proposal.discountShare;
  if (proposal.discountShare <= 0 || proposal.subtotal <= 0 || subtotal <= 0) return 0;
  return Math.min(proposal.orderDiscount, Math.round(proposal.discountShare * (subtotal / proposal.subtotal)));
}

/** Số tiền gõ trong ô không bắt buộc: để trống là 0; số đồng nguyên không âm, sai thì null. */
export function wholeMoney(text: string): number | null {
  if (!text.trim()) return 0;
  const n = parseNumber(text);
  return n !== null && Number.isSafeInteger(n) && n >= 0 ? n : null;
}

/** Tiền hàng của các dòng có nhập số, chưa thuế. */
export const subtotalOf = (lines: readonly InvoiceLineDraft[]) => lines.filter(isActive).reduce((sum, line) => sum + lineMoney(line), 0);

/** Tiền của hóa đơn: hàng + thuế − giảm giá + chi phí khác; tiền ứng của đơn trừ trước, rồi tiền mặt, phần còn lại ghi nợ. */
export function invoiceTotals(form: InvoiceForm, advanceLeft: number): InvoiceTotals {
  const active = form.lines.filter(isActive);
  const subtotal = subtotalOf(form.lines);
  const vatTotal = active.reduce((sum, line) => sum + lineVat(lineMoney(line), line.vatPercent), 0);
  const discount = wholeMoney(form.discount) ?? 0, otherCharges = wholeMoney(form.otherCharges) ?? 0;
  const total = Math.max(0, subtotal + vatTotal - discount + otherCharges);
  const advance = Math.min(Math.max(0, advanceLeft), total), due = total - advance;
  const cash = form.payMode === "cash" && !form.cash.trim() ? due : wholeMoney(form.cash) ?? 0;
  return { subtotal, vatTotal, discount, otherCharges, total, advance, due, cash, rest: Math.max(0, due - cash), extra: Math.max(0, cash - due) };
}

/** Lô mà các dòng lấy quá số kg còn lại; rỗng khi đủ. Lô không có trong danh sách thì máy chủ kiểm tra. */
function overdrawn(lines: readonly InvoiceLineDraft[], lots: readonly LotForSale[], saved: ReadonlyMap<string, number>): string {
  const taken = new Map<string, { line: InvoiceLineDraft; kg: number }>();
  for (const line of lines.filter((l) => isActive(l) && l.lotId && !isSheetLine(l))) {
    const key = takeKey(line.lotId, line.productId);
    taken.set(key, { line, kg: (taken.get(key)?.kg ?? 0) + (lineKg(line) ?? 0) });
  }
  for (const [key, { line, kg }] of taken) {
    const left = lotKgLeft(lots.find((lot) => lot.id === line.lotId), line.productId);
    if (left === null) continue;
    const available = gram(left + (saved.get(key) ?? 0));
    if (gram(kg) > available) return `Lô ${line.lotCode} chỉ còn ${num(available, "kg")} ${line.productName}, hóa đơn đang lấy ${num(gram(kg), "kg")}. Giảm số kg hoặc chọn thêm lô khác.`;
  }
  return "";
}

/** Lỗi đầu tiên của form bằng lời của người dùng; rỗng khi gửi được. `editing`: sửa hóa đơn thì không hỏi tiền. */
export function invoiceProblem(form: InvoiceForm, totals: InvoiceTotals, lots: readonly LotForSale[], saved: ReadonlyMap<string, number>, editing: boolean): string {
  const active = form.lines.filter(isActive);
  if (!active.length) return "Nhập số kg ít nhất một hàng.";
  for (const line of active) {
    if (!line.lotId) return `${line.productName}: chọn lô thu hoạch hoặc phiếu cân.`;
    if (!countsInKg(line) && lineQuantity(line) === null) return `${line.productName}: số ${line.unitName} phải lớn hơn 0, tối đa 3 chữ số sau dấu phẩy.`;
    if (lineKg(line) === null) return `${line.productName}: nhập số kg cân lớn hơn 0, tối đa 3 chữ số sau dấu phẩy.`;
    if (orderPrice(line.unitPrice) === null) return `${line.productName}: nhập đơn giá bằng số đồng lớn hơn 0.`;
  }
  const over = overdrawn(form.lines, lots, saved);
  if (over) return over;
  if (wholeMoney(form.discount) === null) return "Giảm giá phải là số đồng không âm.";
  if (wholeMoney(form.otherCharges) === null) return "Chi phí khác phải là số đồng không âm.";
  if (totals.discount > totals.subtotal + totals.vatTotal + totals.otherCharges) return "Giảm giá không được lớn hơn tổng tiền hàng và thuế.";
  if (form.note.trim().length > INVOICE_LIMITS.note) return `Ghi chú tối đa ${INVOICE_LIMITS.note} ký tự.`;
  if (editing) return "";
  if (wholeMoney(form.cash) === null) return "Tiền mặt khách đưa phải là số đồng không âm.";
  if (totals.rest > 0 && form.walkIn) return "Khách lẻ không ghi nợ được: nhận đủ tiền mặt rồi lưu.";
  if (totals.rest > 0 && form.payMode === "cash") return "Khách chưa đưa đủ tiền: nhận thêm, hoặc chọn Trả sau cho phần còn lại.";
  return "";
}

export const NO_ANSWERS: InvoiceAnswers = { priceLines: [], discount: false, payLater: false, subtract: null, owedBack: false };

/** Các dòng gửi lên: chỉ dòng có số, luôn có kg; số lượng chỉ khi đơn vị khác kg; hỏi giá chỉ khi giá khác giá gốc. */
function bodyLines(lines: readonly InvoiceLineDraft[], answers: InvoiceAnswers): InvoiceLineBody[] {
  return lines.filter(isActive).map((line, index) => {
    const price = orderPrice(line.unitPrice) ?? 0;
    return {
      productId: line.productId, harvestLotId: line.lotId, kg: lineKg(line) ?? 0, unitPrice: price,
      ...(line.orderLineId ? { salesOrderLineId: line.orderLineId } : {}),
      ...(line.sheetId ? { weighingSheetId: line.sheetId } : {}),
      ...(line.unitId ? { unitId: line.unitId } : {}),
      ...(countsInKg(line) ? {} : { quantity: lineQuantity(line) ?? 0 }),
      ...(line.referencePrice !== null && price !== line.referencePrice ? { priceDecidedByOwner: answers.priceLines.includes(index) } : {}),
    };
  });
}

/** Thân lập hóa đơn từ đơn: khách và vùng lấy từ đơn nên không gửi; mã hóa đơn do hệ thống cấp. */
export function createInvoiceBody(orderId: string, form: InvoiceForm, totals: InvoiceTotals, answers: InvoiceAnswers, deduplicationKey: string): CreateInvoiceBody {
  return {
    salesOrderId: orderId, code: null, note: form.note.trim() || null, lines: bodyLines(form.lines, answers), discount: totals.discount || null, discountDecidedByOwner: answers.discount,
    otherCharges: totals.otherCharges || null,
    payment: { cashAmount: totals.cash, rest: totals.rest > 0 ? "PayLater" : "None", subtractExtraFromDebt: answers.subtract, payLaterOwnerAgreed: answers.payLater },
    deduplicationKey,
  };
}

/** Thân sửa hóa đơn: gửi lại toàn bộ; khách, vùng và tiền đã trả giữ nguyên. Máy chủ giữ trường bị bỏ qua nên số 0 và ghi chú rỗng vẫn gửi. */
export function updateInvoiceBody(invoice: Pick<SalesInvoice, "rowVersion" | "code">, form: InvoiceForm, totals: InvoiceTotals, answers: InvoiceAnswers): UpdateInvoiceBody {
  return {
    rowVersion: invoice.rowVersion, code: invoice.code, note: form.note.trim(), lines: bodyLines(form.lines, answers), discount: totals.discount, discountDecidedByOwner: answers.discount,
    otherCharges: totals.otherCharges, ...(answers.owedBack ? { confirmOwedBack: true } : {}),
  };
}
