/** Mã trạng thái của đơn trong danh mục: lời mời ca vẫn trả mã chữ này, không có `statusId`. */
export type PurchaseRequestStatusCode = "AWAITING_RESPONSE" | "AWAITING_STAFF" | "ACCEPTED" | "DECLINED" | "CANCELLED" | "ORDERED" | "AWAITING_TRADER_AGREEMENT";

export type PurchaseStaffing = {
  cages: number;
  workDate: string;
  pickupDate: string;
  cagesPerEmployeePerDay: number;
  requiredEmployees: number;
  invitedEmployees: number;
  approvedEmployees: number;
  declinedEmployees: number;
  pendingEmployees: number;
  hasEnoughStaff: boolean;
  note: string | null;
};

export type MyPurchaseShift = {
  id: string;
  purchaseRequestId: string;
  requestCode: string;
  productName: string;
  cages: number;
  workDate: string;
  pickupDate: string;
  requiredEmployees: number;
  approvedEmployees: number;
  approved: boolean | null;
  reason: string | null;
  note: string | null;
  requestStatus: PurchaseRequestStatusCode;
  canRespond: boolean;
  rowVersion: string;
};

export type RespondPurchaseShift = {
  approved: boolean;
  reason: string;
};
