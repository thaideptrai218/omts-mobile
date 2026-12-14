import type { OrderDecisions, OrderDraft, OrderDraftLine, OrderQuestion, OrderSource, SalesOrderView, SaveSalesOrder } from "@/features/sales/models/SalesOrder";
import type { OrderProduct, OrderProductUnit } from "@/features/sales/models/SalesProduct";
import { ApiError } from "@/services/errors";
import { fromLocalInput, money, num, parseNumber, toLocalInput } from "@/utils/format";

/**
 * Quy tắc thuần của form tạo đơn đặt hàng, giống form "Đặt hàng" của bản web: tiền từng dòng, tổng đơn, kiểm tra trước khi gửi, thân gửi
 * lên máy chủ và câu hỏi lại của máy chủ khi giá hoặc giảm giá cần Chủ HTX đồng ý (MSG-SALE-10). Máy chủ tính lại mọi số khi lưu.
 */

/** Một đơn có tối đa 100 dòng, ghi chú tối đa 1000 ký tự (`SalesOrderRules` của backend). */
export const MAX_ORDER_LINES = 100;
export const MAX_ORDER_NOTE = 1000;

let lineKey = 0;
export const newOrderLine = (): OrderDraftLine => ({ key: ++lineKey, productId: "", unitId: "", quantity: "", unitPrice: "" });

/** Form trống. Chủ HTX chọn nguồn đặt (mặc định Điện thoại như bản web); người khác chỉ lập đơn tại cảng. */
export const newOrderDraft = (owner: boolean, deduplicationKey: string): OrderDraft => ({
  walkIn: false, customer: null, lines: [newOrderLine()], pickupAt: "", source: defaultSource(owner), discount: "", note: "", deduplicationKey,
});
export const defaultSource = (owner: boolean): OrderSource => (owner ? "Phone" : "AtPort");

/** Form sửa một đơn đã lưu: các dòng giữ số đã giao, ghi chú và thuế suất của mình. */
export const draftOfOrder = (order: SalesOrderView): OrderDraft => ({
  walkIn: order.walkInCustomer,
  customer: order.customer && { id: order.customer.id, code: order.customer.code, name: order.customer.name, phone: order.customer.phoneNumber },
  lines: order.lines.map((line) => ({
    key: ++lineKey, productId: line.productId, unitId: line.unitId, quantity: num(line.quantity), unitPrice: num(line.unitPrice),
    saved: {
      productId: line.productId, unitId: line.unitId, unitName: line.unitName, delivered: line.deliveredQuantity, note: line.note,
      vatRateId: line.vatRateId ?? null, vatRateName: line.vatRateName ?? null, vatPercent: line.vatPercent ?? null,
    },
  })),
  pickupAt: order.pickupAt ? toLocalInput(order.pickupAt) : "", source: order.source, discount: order.discount > 0 ? num(order.discount) : "", note: order.note ?? "", deduplicationKey: "",
});

/** Danh mục để sửa đơn: thêm sản phẩm hoặc đơn vị mà đơn đang dùng nhưng danh mục không còn, để dòng cũ vẫn hiện đúng tên. */
export function withOrderProducts(products: readonly OrderProduct[], order: Pick<SalesOrderView, "lines"> | null): OrderProduct[] {
  const list = [...products];
  for (const line of order?.lines ?? []) {
    const unit: OrderProductUnit = { unitId: line.unitId, name: line.unitName, factor: line.factor, isBase: line.factor === 1, salePrice: line.listPrice };
    const at = list.findIndex((p) => p.id === line.productId);
    if (at < 0) list.push({ id: line.productId, code: line.productCode, name: line.productName, unitPrice: null, statusId: 0, units: [unit], salesVatRateName: line.vatRateName, salesVatPercent: line.vatPercent });
    else if (!list[at].units.some((u) => u.unitId === line.unitId)) list[at] = { ...list[at], units: [...list[at].units, unit] };
  }
  return list;
}

/** Phần đã lưu của dòng, khi dòng vẫn là sản phẩm đã lưu. */
export const savedPart = (line: OrderDraftLine) => (line.saved?.productId === line.productId ? line.saved : undefined);

/** Số lượng theo đơn vị của dòng: lớn hơn 0, tối đa 3 chữ số thập phân ("2,5"); sai thì null. */
export function orderQuantity(text: string): number | null {
  const n = parseNumber(text);
  return n !== null && n > 0 && n < 1e12 && Math.round(n * 1000) / 1000 === n ? n : null;
}

/** Đơn giá: số đồng nguyên lớn hơn 0 ("35.000"); sai thì null. */
export function orderPrice(text: string): number | null {
  const n = parseNumber(text);
  return n !== null && Number.isSafeInteger(n) && n > 0 && n <= 999_999_999_999 ? n : null;
}

/** Giảm giá cả đơn: để trống là 0; số đồng nguyên không âm, sai thì null. */
export function orderDiscount(text: string): number | null {
  if (!text.trim()) return 0;
  const n = parseNumber(text);
  return n !== null && Number.isSafeInteger(n) && n >= 0 ? n : null;
}

/** Thành tiền của dòng: số lượng × đơn giá, làm tròn nửa lên tới đồng như backend. */
export const lineAmount = (quantity: number, unitPrice: number) => Math.round((Math.round(quantity * 1000) * unitPrice) / 1000);

/** Thuế GTGT của dòng: thành tiền × phần trăm, làm tròn nửa lên tới đồng; không chịu thuế (null) hoặc 0% thì 0. */
export function lineVat(amount: number, percent: number | null | undefined): number {
  if (!percent || percent <= 0 || amount <= 0) return 0;
  return Math.floor((amount * Math.round(percent * 100) + 5000) / 10000);
}

/** Bỏ dấu, chữ thường, để so tên đơn vị. */
const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").trim().toLowerCase();

/** Đơn vị Lồng, viết hoa hay thường, có dấu hay không. */
export const isCageUnit = (name: string) => fold(name) === "long";

/** Đơn vị của dòng mới: Lồng khi sản phẩm bán theo lồng (như bản web), không thì đơn vị gốc kg. */
export const defaultUnit = (product: OrderProduct): OrderProductUnit | undefined =>
  product.units.find((unit) => !unit.isBase && isCageUnit(unit.name)) ?? product.units.find((unit) => unit.isBase) ?? product.units[0];

/** Thêm đơn vị Lồng ước tính cho sản phẩm bán theo kg mà chưa có đơn vị Lồng, khi biết một lồng khoảng mấy kg. */
export function withEstimatedCage(product: OrderProduct, kgPerCage: number | null | undefined): OrderProduct {
  const base = product.units.find((unit) => unit.isBase);
  if (!base || !kgPerCage || kgPerCage <= 0 || product.units.some((unit) => isCageUnit(unit.name))) return product;
  return { ...product, units: [...product.units, { unitId: `cage:${base.unitId}`, name: "Lồng", factor: kgPerCage, isBase: false, salePrice: base.salePrice, estimatedCage: true }] };
}

/** Giá niêm yết của một đơn vị: giá riêng của đơn vị, không có thì giá mỗi kg nhân số kg của đơn vị. Lồng ước tính thì vẫn là giá mỗi kg. */
export const listPriceOf = (unit: OrderProductUnit, product: OrderProduct): number | null =>
  unit.estimatedCage ? unit.salePrice ?? product.unitPrice : unit.salePrice ?? (product.unitPrice == null ? null : Math.round(product.unitPrice * unit.factor));

/** Tên đơn vị mà đơn giá tính theo: lồng ước tính thì giá vẫn theo kg. */
export const priceUnitName = (unit: OrderProductUnit | undefined) => (unit?.estimatedCage ? "kg" : unit?.name ?? "");

/** Số lượng lưu vào đơn: lồng ước tính đổi ra kg (tới gam), đơn vị khác giữ nguyên. */
const soldQuantity = (quantity: number, unit: OrderProductUnit | undefined) => (unit?.estimatedCage ? Math.round(quantity * unit.factor * 1000) / 1000 : quantity);

/** Dòng mới chọn sản phẩm (hoặc đổi đơn vị): đơn giá về giá niêm yết của đơn vị đó, có dấu chấm nhóm nghìn ("2.000.000") cho dễ đọc. */
export function withProduct(line: OrderDraftLine, product: OrderProduct, unit = defaultUnit(product)): OrderDraftLine {
  const price = unit ? listPriceOf(unit, product) : null;
  return { ...line, productId: product.id, unitId: unit?.unitId ?? "", unitPrice: price === null ? "" : num(price) };
}

/** Những gì một dòng đã đủ để tính: sản phẩm, đơn vị, số đã đọc được, giá niêm yết, thành tiền và thuế (0 khi chưa đủ số). */
export function lineFacts(line: OrderDraftLine, products: readonly OrderProduct[]) {
  const product = products.find((p) => p.id === line.productId);
  const unit = product?.units.find((u) => u.unitId === line.unitId);
  const quantity = orderQuantity(line.quantity), unitPrice = orderPrice(line.unitPrice);
  const sold = quantity === null ? null : soldQuantity(quantity, unit);
  const amount = sold !== null && unitPrice !== null ? lineAmount(sold, unitPrice) : 0;
  const saved = savedPart(line);
  const vatPercent = saved ? saved.vatPercent : product?.salesVatPercent, vatName = saved ? saved.vatRateName : product?.salesVatRateName;
  return { product, unit, quantity, sold, unitPrice, listPrice: product && unit ? listPriceOf(unit, product) : null, amount, vat: lineVat(amount, vatPercent), vatName };
}

/** Tiền của đơn: tiền hàng (chưa thuế), thuế GTGT bán ra theo thuế suất của từng sản phẩm, và khách cần trả = tiền hàng + thuế − giảm giá. */
export function orderTotals(lines: readonly OrderDraftLine[], products: readonly OrderProduct[], discount: number) {
  const facts = lines.map((line) => lineFacts(line, products));
  const subtotal = facts.reduce((sum, f) => sum + f.amount, 0);
  const vatTotal = facts.reduce((sum, f) => sum + f.vat, 0);
  return { subtotal, vatTotal, discount, total: Math.max(0, subtotal + vatTotal - discount) };
}

/**
 * Lỗi đầu tiên của form, bằng lời của người dùng; rỗng khi gửi được. Mọi dòng trên form đều phải đủ (dòng thừa thì bỏ đi), để số dòng
 * máy chủ nêu trùng với số dòng trên màn. `earliest` là giờ hẹn lấy hàng sớm nhất dạng giá trị ô ngày giờ ("2026-12-04T09:30", giờ HTX): hiện tại với đơn mới, lúc đặt hàng với
 * đơn đang sửa (giờ hẹn đã qua thì được giữ).
 */
export function validateOrder(draft: OrderDraft, products: readonly OrderProduct[], earliest: string, editing = false): string {
  if (!draft.walkIn && !draft.customer) return "Chọn khách hàng có hồ sơ, hoặc chọn Khách lẻ.";
  if (!draft.lines.length) return "Thêm ít nhất một dòng hàng.";
  if (draft.lines.length > MAX_ORDER_LINES) return `Một đơn có tối đa ${MAX_ORDER_LINES} dòng hàng.`;
  for (const [index, line] of draft.lines.entries()) {
    const f = lineFacts(line, products), n = index + 1;
    if (!f.product) return `Dòng ${n}: chọn sản phẩm.`;
    if (!f.unit) return `Dòng ${n}: chọn đơn vị.`;
    if (f.quantity === null) return `Dòng ${n}: nhập số lượng lớn hơn 0, tối đa 3 chữ số sau dấu phẩy.`;
    if (f.unitPrice === null) return `Dòng ${n}: nhập đơn giá bằng số đồng lớn hơn 0.`;
    const saved = savedPart(line);
    if (saved && saved.unitId === line.unitId && f.quantity < saved.delivered) return `Dòng ${n}: số lượng không được nhỏ hơn số đã giao (${num(saved.delivered, saved.unitName)}).`;
  }
  const discount = orderDiscount(draft.discount);
  if (discount === null) return "Giảm giá phải là số đồng không âm.";
  if (discount > orderTotals(draft.lines, products, 0).subtotal) return "Giảm giá không được lớn hơn tiền hàng.";
  if (draft.pickupAt && draft.pickupAt.slice(0, 16) < earliest.slice(0, 16)) return editing ? "Hẹn lấy hàng không được sớm hơn lúc đặt hàng." : "Hẹn lấy hàng không được ở quá khứ.";
  if (draft.note.trim().length > MAX_ORDER_NOTE) return `Ghi chú tối đa ${MAX_ORDER_NOTE} ký tự.`;
  return "";
}

/** Thân gửi lên khi lưu; chỉ gọi sau khi `validateOrder` không báo lỗi. Dòng đặt theo lồng ước tính gửi bằng kg. */
export function buildOrderBody(draft: OrderDraft, products: readonly OrderProduct[], decisions: OrderDecisions): SaveSalesOrder {
  return {
    code: null,
    customerId: draft.walkIn ? null : draft.customer?.id ?? null,
    walkInCustomer: draft.walkIn,
    source: draft.source,
    pickupAt: draft.pickupAt ? fromLocalInput(draft.pickupAt.slice(0, 16)) : null,
    note: draft.note.trim() || null,
    discount: orderDiscount(draft.discount) ?? 0,
    discountDecidedByOwner: decisions.discount,
    lines: draft.lines.map((line, index) => {
      const f = lineFacts(line, products), saved = savedPart(line);
      return {
        productId: line.productId,
        unitId: f.unit?.estimatedCage ? f.product?.units.find((unit) => unit.isBase)?.unitId ?? line.unitId : line.unitId,
        quantity: f.sold ?? 0,
        unitPrice: f.unitPrice ?? 0,
        priceDecidedByOwner: decisions.lines.includes(index),
        note: saved?.note ?? null,
        ...(saved?.vatRateId ? { vatRateId: saved.vatRateId } : {}),
      };
    }),
    ...(draft.deduplicationKey ? { deduplicationKey: draft.deduplicationKey } : {}),
  };
}

export const NO_DECISIONS: OrderDecisions = { lines: [], discount: false };
const LINE_FIELD = /^lines\[(\d{1,3})\]\.priceDecidedByOwner$/;

/** Câu hỏi lại của máy chủ (409 MSG-SALE-10, có `confirmationField`) bằng tiếng Việt, dựng từ tham số máy chủ gửi kèm; lỗi khác thì null. */
export function orderQuestion(error: unknown): OrderQuestion | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const field = typeof error.details.confirmationField === "string" ? error.details.confirmationField : "";
  const p = (error.details.parameters ?? {}) as Record<string, unknown>;
  if (field === "discountDecidedByOwner") {
    return { field, title: "Giảm giá cần Chủ HTX đồng ý", text: `Giảm ${money(Number(p.discount_amount ?? 0))} cho đơn này cần Chủ HTX đồng ý. Chủ HTX đã đồng ý chưa?` };
  }
  const line = LINE_FIELD.exec(field);
  if (!line) return null;
  const n = typeof error.details.lineNumber === "number" ? error.details.lineNumber : Number(line[1]) + 1;
  const unit = typeof p.unit_name === "string" && p.unit_name ? `/${p.unit_name}` : "";
  const name = typeof p.product_name === "string" && p.product_name ? ` (${p.product_name})` : "";
  return {
    field,
    title: "Đơn giá khác bảng giá",
    text: `Dòng ${n}${name}: giá niêm yết ${money(Number(p.list_price ?? 0))}${unit}, đơn nhập ${money(Number(p.unit_price ?? 0))}${unit}. Chủ HTX đã đồng ý mức giá này chưa?`,
  };
}

/** Ghi nhận câu trả lời "Chủ HTX đã đồng ý" cho trường máy chủ hỏi, để gửi lại cùng thân đơn. */
export function withAnswer(decisions: OrderDecisions, field: string): OrderDecisions {
  const line = LINE_FIELD.exec(field);
  if (line) return { ...decisions, lines: [...decisions.lines, Number(line[1])] };
  if (field === "discountDecidedByOwner") return { ...decisions, discount: true };
  return decisions;
}
