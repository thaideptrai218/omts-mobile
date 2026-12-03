import type { Paged } from "@/models/Pagination";

/** Một đơn hàng để gắn vào phiếu cân (`GET api/sales-orders`): chỉ các trường màn chọn đơn dùng. */
export type SalesOrderOption = {
  id: string;
  code: string;
  statusId: number;
  status: string;
  pickupAt: string | null;
  customerName: string | null;
  walkInCustomer: boolean;
  progress: { unitName: string; ordered: number; delivered: number }[];
};

export type SalesOrderOptionPage = Paged<SalesOrderOption>;

/** Đơn mà kế hoạch thu hoạch của lô phục vụ (`GET api/harvest-lots/{id}`, phần `references`): xếp lên đầu khi chọn đơn cho phiếu cân. */
export type LotOrderRefs = {
  references: { salesOrders: { id: string; code: string }[] } | null;
};
