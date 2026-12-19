import type { Paged } from "@/models/Pagination";

/** Đã giao bao nhiêu trên số đã đặt, theo từng đơn vị ("60/100 kg"). `orderedCages`: số đặt quy ra lồng; null khi không biết một lồng mấy kg, hoặc backend cũ không trả. */
export type OrderProgress = { unitName: string; ordered: number; delivered: number; orderedCages?: number | null };

/** Một đơn hàng để gắn vào phiếu cân (`GET api/sales-orders`): chỉ các trường màn chọn đơn dùng. */
export type SalesOrderOption = {
  id: string;
  code: string;
  statusId: number;
  status: string;
  pickupAt: string | null;
  customerName: string | null;
  walkInCustomer: boolean;
  progress: OrderProgress[];
};

export type SalesOrderOptionPage = Paged<SalesOrderOption>;

/** Đơn mà kế hoạch thu hoạch của lô phục vụ (`GET api/harvest-lots/{id}`, phần `references`): xếp lên đầu khi chọn đơn cho phiếu cân. */
export type LotOrderRefs = {
  references: { salesOrders: { id: string; code: string }[] } | null;
};

/** Nguồn đặt của đơn: khách đặt qua ứng dụng, gọi điện, hoặc đến tận cảng. */
export type OrderSource = "Web" | "App" | "Phone" | "AtPort";

/** Lọc danh sách đơn: đang mở là Phiếu tạm và Đang giao. */
export type SalesOrderFilter = "open" | "completed" | "cancelled" | "all";

/** Một dòng của danh sách đơn đặt hàng (`GET api/sales-orders`). */
export type SalesOrderRow = {
  id: string;
  code: string;
  statusId: number;
  status: string;
  orderedAt: string;
  pickupAt: string | null;
  customerCode: string | null;
  customerName: string | null;
  customerPhone: string | null;
  walkInCustomer: boolean;
  source: OrderSource;
  total: number;
  invoicedTotal: number;
  customerPaid: number;
  progress: OrderProgress[];
};

export type SalesOrderPage = Paged<SalesOrderRow>;

/** Một dòng hàng của đơn: số lượng và giá theo đơn vị của dòng (kg, Lồng...), giá chưa có thuế GTGT. */
export type SalesOrderLine = {
  id: string;
  lineNumber: number;
  productId: string;
  productCode: string;
  productName: string;
  unitId: string;
  unitName: string;
  /** Số kg của một đơn vị: 1 khi đơn vị là kg. */
  factor: number;
  quantity: number;
  /** Số kg ước tính một lồng của sản phẩm; null khi không biết. */
  kgPerCage?: number | null;
  unitPrice: number;
  listPrice: number;
  amount: number;
  deliveredQuantity: number;
  note: string | null;
  vatRateId?: string | null;
  vatRateName?: string | null;
  vatPercent?: number | null;
  vatAmount?: number;
};

/** Một đơn đặt hàng (`GET api/sales-orders/{id}`): chỉ các trường màn chi tiết trên điện thoại dùng. */
export type SalesOrderView = {
  id: string;
  code: string;
  statusId: number;
  status: string;
  orderedAt: string;
  pickupAt: string | null;
  customer: { id: string; code: string; name: string; phoneNumber: string | null } | null;
  walkInCustomer: boolean;
  source: OrderSource;
  receivedBy: { id: string; name: string };
  createdBy: { id: string; name: string } | null;
  note: string | null;
  subtotal: number;
  vatTotal?: number;
  discount: number;
  total: number;
  invoicedTotal: number;
  customerPaid: number;
  lines: SalesOrderLine[];
  progress: OrderProgress[];
  invoices: { id: string; code: string; invoicedAt: string; total: number; statusId: number; status: string }[];
  /** Các khoản khách ứng trước cho đơn; `advanceLeft` là phần chưa trừ vào hóa đơn. */
  advances: { paymentId: string; amount: number; statusId: number }[];
  advanceLeft: number;
  /** Các kế hoạch thu hoạch của đơn; `purchaseRequest` là yêu cầu mua của thương lái sinh ra đơn. Hủy đơn không hủy theo hai thứ này. */
  harvestPlans: { id: string; code: string; statusId: number }[];
  purchaseRequest: { id: string; statusId: number } | null;
  /**
   * Việc người đang xem làm được với đơn lúc này: "PlanHarvest" lập kế hoạch thu hoạch (Chủ HTX, đơn còn mở), "Process" lập hóa đơn, "Edit" sửa đơn còn mở, "Finish" kết thúc đơn
   * đang giao, "Cancel" hủy đơn (Chủ HTX, đơn còn mở và chưa có hóa đơn).
   */
  allowedActions: string[];
  cancelReason: string | null;
  rowVersion: string;
};

/** Một dòng gửi lên khi lưu đơn. `priceDecidedByOwner`: Chủ HTX đã đồng ý giá khác giá niêm yết của đơn vị. */
export type SaveSalesOrderLine = {
  productId: string;
  unitId: string;
  quantity: number;
  unitPrice: number;
  priceDecidedByOwner: boolean;
  note: string | null;
  /** Thuế suất dòng đã lưu đang có; bỏ trống thì máy chủ lấy thuế suất của sản phẩm. */
  vatRateId?: string;
};

/**
 * Thân `POST api/sales-orders`, và `PUT` khi sửa (kèm `rowVersion`, không có `deduplicationKey`; mã đơn, người nhận đặt, thời gian đặt để trống là giữ nguyên). Khách lẻ thì `customerId` rỗng và `walkInCustomer` bật. Mã đơn để trống cho hệ thống tự cấp; người nhận
 * đặt và thời gian đặt là người lập và lúc lưu. `deduplicationKey` giữ nguyên cho mọi lần gửi lại của cùng một form.
 */
export type SaveSalesOrder = {
  code: null;
  customerId: string | null;
  walkInCustomer: boolean;
  source: OrderSource;
  pickupAt: string | null;
  note: string | null;
  discount: number;
  discountDecidedByOwner: boolean;
  lines: SaveSalesOrderLine[];
  deduplicationKey?: string;
  rowVersion?: string;
};

export type SalesOrderSaved = { order: SalesOrderView; message: string; messageCode: string };

/** Đơn vừa hủy; `creditLeft` là tiền ứng còn lại, thành tín dụng của khách. */
export type SalesOrderClosed = { order: SalesOrderView; creditLeft: number };

/** Khách có hồ sơ được chọn cho đơn. */
export type OrderCustomer = { id: string; code: string; name: string; phone: string | null };

/** Những gì dòng đã lưu của đơn đang sửa có sẵn: số đã giao, ghi chú và thuế suất được giữ khi dòng vẫn là sản phẩm đó. */
export type OrderSavedLine = { productId: string; unitId: string; unitName: string; delivered: number; note: string | null; vatRateId: string | null; vatRateName: string | null; vatPercent: number | null };

/** Một dòng hàng trên form: số lượng và đơn giá giữ nguyên chữ người dùng gõ. */
export type OrderDraftLine = { key: number; productId: string; unitId: string; quantity: string; unitPrice: string; saved?: OrderSavedLine };

/** Form tạo đơn. `pickupAt` là giá trị của ô ngày giờ ("2026-12-05T07:30"), rỗng là chưa hẹn. */
export type OrderDraft = {
  walkIn: boolean;
  customer: OrderCustomer | null;
  lines: OrderDraftLine[];
  pickupAt: string;
  source: OrderSource;
  discount: string;
  note: string;
  deduplicationKey: string;
};

/** Câu trả lời cho câu hỏi của máy chủ: Chủ HTX đã đồng ý giá của dòng nào (theo vị trí) và khoản giảm giá. */
export type OrderDecisions = { lines: number[]; discount: boolean };

/** Câu hỏi lại của máy chủ (409 MSG-SALE-10): trường cần bật khi gửi lại và câu hỏi bằng tiếng Việt. */
export type OrderQuestion = { field: string; title: string; text: string };
