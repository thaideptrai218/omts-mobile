import type { PurchaseStaffing } from "@/features/sales/models/PurchaseStaffing";

/** Khóa lọc danh sách yêu cầu mua của nhân viên: tất cả hoặc một trạng thái (service đổi sang `statusId`). */
export type PurchaseFilter = "all" | "awaitingResponse" | "awaitingStaff" | "awaitingTraderAgreement" | "accepted" | "ordered" | "declined" | "cancelled";

/** Phản hồi của Chủ HTX (SALE-10.1): khi từ chối thì số lồng, ngày nhận và cho trả sau để trống. */
export type PurchaseRequestResponse = {
  acceptedCages: number | null;
  pickupDate: string | null;
  payLaterAgreed: boolean | null;
  note: string | null;
  respondedAt: string;
};

/**
 * Điều kiện Chủ HTX đề xuất (quyết định 29/11/2026): số lồng, giá mỗi kg, ngày nhận. Đang chờ khi `statusId` là 3207; `agreedAt` khi thương lái đã đồng ý.
 * Null khi chưa đề xuất, hoặc thương lái đã gửi lại điều kiện khác.
 */
export type PurchaseRequestProposal = {
  cages: number;
  pricePerKg: number;
  pickupDate: string;
  note: string | null;
  proposedAt: string;
  agreedAt: string | null;
};

/**
 * Số kg và thành tiền ước tính (quyết định 29/11/2026): số lồng đã nhận, nếu chưa nhận thì số lồng đang áp dụng, nhân số kg một lồng (hệ số đơn vị Lồng của
 * sản phẩm, không có thì số kg trung bình mỗi lồng của HTX); thành tiền theo giá mỗi kg đang áp dụng, null khi không có giá. Chỉ là ước tính: kg bán thật cân ở cảng.
 */
export type PurchaseRequestEstimate = { kgPerCage: number; kg: number; amount: number | null };

/** Số kg và thành tiền ước tính tính trên form trước khi gửi; thành tiền null khi chưa nhập giá. */
export type PurchaseEstimateDraft = { kg: number; amount: number | null };

/** Lần gần nhất thương lái gửi lại điều kiện khác cho đề xuất của HTX; điều kiện đó đã thành điều kiện hiện tại của yêu cầu. */
export type PurchaseRequestCounter = { note: string | null; counteredAt: string };

/** Kế hoạch ngày làm thu hoạch lập cho yêu cầu: đủ người (`staffed`) thì Chủ HTX mới nhận đơn được. */
export type PurchaseRequestWorkPlan = {
  id: string;
  code: string;
  /** `Locked`: đã chốt người (đội cố định, mở mã điểm danh), có thể còn thiếu người. */
  status: "Staffing" | "Ready" | "Locked" | "InProgress" | "Completed" | "Cancelled";
  workDate: string;
  requiredPeople: number;
  staffed: boolean;
};

/** Hồ sơ thương lái của yêu cầu, để Chủ HTX quyết định (SCR-SALE-02). Công nợ là 0 khi chưa có hóa đơn. */
export type PurchaseRequestCustomer = {
  id: string;
  name: string;
  phoneNumber: string | null;
  currentDebt: number;
};

/** Một lần gửi phản hồi qua SMS hoặc Zalo OA, kèm trạng thái giao (BR-SALE-09). */
export type PurchaseRequestSending = {
  channel: string;
  phoneNumber: string | null;
  deliveryStatusId: number | null;
  deliveryStatus: string | null;
  deliveryStatusAt: string | null;
};

/**
 * Phần chung của yêu cầu mua mà nhân viên và thương lái cùng thấy. `status` là tên tiếng Anh của server, không hiện cho người dùng:
 * nhãn tiếng Việt lấy theo `statusId` và `fulfilled`.
 */
type PurchaseRequestBase = {
  id: string;
  code: string;
  productId: string;
  productName: string;
  /** Số lồng, giá mỗi kg, ngày nhận hiện tại: lúc thương lái gửi, sau khi đồng ý đề xuất, hoặc sau khi thương lái gửi lại. */
  requestedCages: number;
  pickupDate: string;
  note: string | null;
  sentAt: string;
  statusId: number;
  status: string;
  /** Đã có hóa đơn nhận đủ đơn (BR-SALE-01); `statusId` vẫn là Đã chấp nhận. */
  fulfilled: boolean;
  /** Phản hồi của Chủ HTX; null khi chưa phản hồi. */
  response: PurchaseRequestResponse | null;
  cancelReason: string | null;
  cancelledAt: string | null;
  rowVersion: string;
  /** Giá mỗi kg hàu; null với yêu cầu gửi trước 29/11/2026. */
  pricePerKg: number | null;
  proposal: PurchaseRequestProposal | null;
  /** Điều kiện đang áp dụng: dùng để hiện và để chặn số lồng khi nhận đơn. */
  agreedCages: number;
  agreedPricePerKg: number | null;
  agreedPickupDate: string | null;
  /** Null khi server không tìm thấy sản phẩm hoặc HTX. */
  estimate: PurchaseRequestEstimate | null;
  counter: PurchaseRequestCounter | null;
  /** Chủ HTX lập thay khách gọi điện hoặc đến tận nơi (OMTS-223). */
  placedByCooperative: boolean;
};

/** Yêu cầu mua như nhân viên thấy (SCR-SALE-02). */
export type PurchaseRequest = PurchaseRequestBase & {
  customer: PurchaseRequestCustomer;
  sendings: PurchaseRequestSending[];
  /** Kế hoạch nhân lực Chủ HTX gửi trước khi nhận đơn; null khi chưa gửi. */
  staffing: PurchaseStaffing | null;
  /** Đơn hàng (DH) tạo ngay khi thương lái gửi yêu cầu; kế hoạch thu hoạch gắn với đơn này. Backend cũ không gửi trường này. */
  salesOrderId?: string | null;
  salesOrderCode?: string | null;
  /** Chủ HTX hủy được yêu cầu do chính mình lập. */
  canCancel: boolean;
  /** Kế hoạch ngày làm thu hoạch của yêu cầu; null khi chưa lập. */
  workPlan: PurchaseRequestWorkPlan | null;
};

/** Yêu cầu mua như chính thương lái thấy (SCR-SALE-01): không có dữ liệu của khách khác hay trường nội bộ. */
export type TraderPurchaseRequest = PurchaseRequestBase & {
  canCancel: boolean;
  /** HTX đề xuất điều kiện khác mà thương lái chưa trả lời: hiện Đồng ý, Gửi lại điều chỉnh, Từ chối. */
  canAnswerProposal: boolean;
  /** Ngày nhận sớm nhất được gửi lại: ngày làm của kế hoạch thu hoạch; null khi chưa có kế hoạch (sớm nhất là hôm nay). */
  earliestPickupDate: string | null;
};

/** Mua hàng của tôi (SALE-10), phần yêu cầu mua. `messageCode` là MSG-GEN-11 khi hồ sơ chưa có yêu cầu nào. */
export type MyPurchases = {
  requests: TraderPurchaseRequest[];
  page: number;
  pageSize: number;
  total: number;
  message: string | null;
  messageCode: string | null;
};

/** Yêu cầu vừa gửi kèm MSG-GEN-05. `replayed` khi lần gửi lại trả về yêu cầu đã lưu trước đó. */
export type PurchaseRequestSaved = {
  request: TraderPurchaseRequest;
  message: string;
  messageCode: string;
  replayed: boolean;
};

export type PurchaseDraft = {
  productId: string;
  cages: string;
  /** Giá mỗi kg hàu, đồng (bắt buộc từ 29/11/2026). */
  pricePerKg: string;
  pickupDate: string;
  note: string;
  clientOperationId: string;
};

/** Chủ HTX đề xuất điều kiện khác, cả khi đã có kế hoạch: số lồng (không quá số đang đặt), giá mỗi kg, ngày nhận (không trước ngày làm của kế hoạch). */
export type ProposePurchaseRequest = { cages: number; pricePerKg: number; pickupDate: string; note: string };

/** Thương lái gửi lại điều kiện khác cho đề xuất của HTX: số lồng, giá mỗi kg, ngày nhận, lời nhắn. Yêu cầu quay về chờ HTX phản hồi. */
export type CounterPurchaseRequest = { cages: number; pricePerKg: number; pickupDate: string; note: string };

/** Chủ HTX lập yêu cầu thay khách gọi điện hoặc đến tận nơi (OMTS-223). */
export type CustomerPurchaseDraft = PurchaseDraft & { customerId: string };

/** Yêu cầu Chủ HTX vừa lập, kèm MSG-GEN-05; `replayed` khi lần gửi lại trả về yêu cầu đã lưu. */
export type PurchaseRequestRecorded = { request: PurchaseRequest; message: string; messageCode: string; replayed: boolean };

/** Chủ HTX nhận đơn (SALE-03.0): khi kế hoạch ngày làm thu hoạch của yêu cầu đã đủ người, số lồng không quá số đã thống nhất. */
export type AcceptPurchaseRequest = {
  acceptedCages: number;
  pickupDate: string;
  payLaterAgreed: boolean;
  note: string;
  /** Các lô đã cân còn dư mà đơn được bán từ đó, khi yêu cầu chưa có kế hoạch thu hoạch (quyết định 22/12/2026). */
  harvestLotIds?: string[];
};
