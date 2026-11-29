/** Kế hoạch ngày làm (`api/work-day-plans`): một ngày, một nơi (bè, hoặc vùng với ươm giống), một loại việc. */
export type PlanKind = "Harvest" | "Nursery" | "Seeding";
export type PlanStatus = "Staffing" | "Ready" | "InProgress" | "Completed" | "Cancelled";
export type MemberState = "Invited" | "Accepted" | "ConfirmedOnBehalf" | "Declined" | "Expired" | "Unsuccessful";

export type PlanZoneRef = { id: string; code: string; name: string };
export type PlanRaftRef = { id: string; code: string };
export type PlanBatchRef = { id: string; code: string };
export type PlanHarvestRef = { harvestPlanId: string; harvestPlanCode: string; lineId: string; lineNumber: number };
export type PlanAccountRef = { id: string; name: string };
/** Yêu cầu mua mà kế hoạch thu hoạch được lập cho (quyết định 29/11/2026), với số lồng đã thống nhất. */
export type PlanPurchaseRef = { id: string; code: string; customerName: string; productName: string; cages: number; pickupDate: string };

/** Đã đủ người khi `present` (người đã xác nhận cộng người thuê ngoài) đạt `required`; người phụ trách không tính. */
export type PlanStaffing = {
  required: number;
  confirmed: number;
  outsiders: number;
  present: number;
  missing: number;
  invited: number;
  full: boolean;
};

export type PlanAllowed = {
  canEdit: boolean;
  canCancel: boolean;
  canComplete: boolean;
  canStaff: boolean;
  canSetRequiredPeople: boolean;
  canPayOutsiders: boolean;
};

export type PlanMember = {
  id: string;
  employeeId: string;
  code: string | null;
  name: string;
  phoneNumber: string | null;
  state: MemberState;
  invitedAt: string;
  deadline: string | null;
  respondedAt: string | null;
  reason: string | null;
  confirmedBy: string | null;
  hasAccount: boolean;
  /** Phân công của người đã xác nhận trong ngày của kế hoạch; dùng để vào ca, ra ca. */
  assignmentId: string | null;
  rowVersion: string;
};

export type PlanOutsider = {
  id: string;
  people: number;
  ratePerSession: number;
  amount: number;
  payeeName: string | null;
  note: string | null;
  paid: boolean;
  cashVoucherCode: string | null;
  paidAt: string | null;
  rowVersion: string;
};

/** Bản ghi kế hoạch đã tạo ra: phiên thả giống (kèm chu kỳ) hoặc lô ươm. Chỉ có trong chi tiết. */
export type PlanRecord = { kind: string; id: string; code: string | null; cycleId: string | null };

export type WorkDayPlan = {
  id: string;
  code: string;
  kind: PlanKind;
  status: PlanStatus;
  workDate: string;
  startsAt: string | null;
  expectedEndAt: string | null;
  zone: PlanZoneRef;
  raft: PlanRaftRef | null;
  nurseryBatch: PlanBatchRef | null;
  harvestPlan: PlanHarvestRef | null;
  responsible: PlanAccountRef;
  createdBy: string;
  requiredPeople: number;
  staffing: PlanStaffing;
  note: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  allowed: PlanAllowed;
  createdAt: string;
  rowVersion: string;
  /** Null trong danh sách. */
  members: PlanMember[] | null;
  outsiders: PlanOutsider[] | null;
  record: PlanRecord | null;
  purchaseRequest: PlanPurchaseRef | null;
};

export type PlanResponsible = { accountId: string; name: string; isCaller: boolean };

/** Cảnh báo khi chọn người mời: nghỉ phép đã duyệt hoặc đã có việc ở nơi khác; không bao giờ chặn. */
export type PlanAvailability = { employeeId: string; onLeave: boolean; checkedIn: boolean; planId: string | null; place: string | null };

export type CreateWorkDayPlan = {
  kind: PlanKind;
  /** Bắt buộc với kế hoạch Thu hoạch: yêu cầu mua đang chờ phản hồi mà kế hoạch thu cho. */
  purchaseRequestId: string | null;
  workDate: string;
  startsAt: string | null;
  expectedEndAt: string | null;
  zoneId: string | null;
  raftId: string | null;
  responsibleAccountId: string | null;
  requiredPeople: number;
  note: string | null;
  clientOperationId: string;
};

export type OutsiderBody = { people: number; ratePerSession: number; payeeName: string | null; note: string | null };
export type DeadlineMinutes = 15 | 30 | 60;
