/**
 * Kế hoạch ngày làm (`api/work-day-plans`): một ngày, một nơi (bè, hoặc vùng với ươm giống), một loại việc. `Other` là việc khác: một loại
 * công việc trong danh mục (tên ở `jobType`), ở một vùng và có thể ở một bè; không có ghi nhận, xong việc thì bấm Hoàn thành.
 */
export type PlanKind = "Harvest" | "Nursery" | "Seeding" | "Other";
/** Việc của kế hoạch Ươm giống: bắt đầu mẻ ươm mới từ một lô giống, chăm sóc hoặc hoàn tất một đợt ươm đang chạy. */
export type NurseryAction = "Start" | "Care" | "Complete";
/** `Locked` "Đã chốt": người phụ trách đã chốt người (không mời thêm; bắt đầu ngày làm, tức mở mã vào ca, và giao KHT mở sau bước này). */
export type PlanStatus = "Staffing" | "Ready" | "Locked" | "InProgress" | "Completed" | "Cancelled";
export type MemberState = "Invited" | "Accepted" | "ConfirmedOnBehalf" | "Declined" | "Expired" | "Unsuccessful";

export type PlanZoneRef = { id: string; code: string; name: string };
export type PlanRaftRef = { id: string; code: string };
export type PlanBatchRef = { id: string; code: string };
/** Lô giống mà kế hoạch Ươm giống "Bắt đầu" lấy giống: `code` là mã lô (PN000123-1), `name` là tên giống. */
export type PlanSeedLotRef = { id: string; code: string; name: string | null };
/** Loại hàu của kế hoạch: của đợt ươm nguồn (Thả giống), của lô giống (Ươm Bắt đầu) hoặc của đợt ươm đang làm (Chăm sóc, Hoàn tất). */
export type PlanProductRef = { id: string; name: string };
/**
 * Loại công việc của kế hoạch Việc khác (tiền công theo ca của người làm tính theo loại này). Cũng là một dòng của
 * `GET api/work-day-plans/other-job-options`: loại công việc đang dùng, trừ Thu hoạch, Ươm và Treo giống (ba việc có loại kế hoạch riêng).
 */
export type PlanJobTypeRef = { id: string; name: string };
/** Ca làm việc của kế hoạch; giờ dạng "HH:mm:ss", giờ xong không sau giờ bắt đầu là ca qua đêm. */
export type PlanShiftRef = { id: string; name: string; start: string; end: string; breakMinutes: number; checkInFrom: string; checkInTo: string };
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
  /** "Thiếu n người" khi kế hoạch còn mở mà thiếu người; chỉ cảnh báo, không chặn gì. Backend cũ không gửi. */
  warning?: string | null;
};

export type PlanAllowed = {
  canEdit: boolean;
  canCancel: boolean;
  canComplete: boolean;
  canStaff: boolean;
  canSetRequiredPeople: boolean;
  canPayOutsiders: boolean;
  /** Người phụ trách hoặc Chủ HTX, khi kế hoạch đã chốt hoặc đang làm: tạo mã QR điểm danh và điểm danh hộ. Backend cũ không gửi. */
  canTakeAttendance?: boolean;
  /** "Chốt người" được: kế hoạch đang thiếu hoặc đủ người, chưa làm. Backend cũ không gửi. */
  canLock?: boolean;
  /** "Bỏ chốt người" được: kế hoạch đang ở trạng thái đã chốt. Backend cũ không gửi. */
  canUnlock?: boolean;
};

/** Mã QR điểm danh cho vào ca hoặc cho ra ca. */
export type PlanAttendanceAction = "CheckIn" | "CheckOut";

/** Cách ghi giờ: `PlanCode` là tự quét mã của người phụ trách, `Manual` là điểm danh hộ. */
export type AttendanceMethod = "QrCode" | "Manual" | "CrewStart" | "Request" | "Correction" | "PlanCode";

/** Mã QR điểm danh của kế hoạch (quyết định 29/11/2026): vẽ `code` thành QR, xin mã mới trước khi hết `lifetimeSeconds`. */
export type PlanAttendanceCode = {
  planId: string;
  planCode: string;
  action: PlanAttendanceAction;
  code: string;
  expiresAt: string;
  lifetimeSeconds: number;
  /** Phiên điểm danh mà mã thuộc về; hết phiên là mã chết. Backend cũ không gửi. */
  sessionId?: string;
  sessionExpiresAt?: string;
};

/** Giờ vừa ghi khi nhân viên quét mã điểm danh, kèm MSG-GEN-05 (hoặc MSG-LABOR-12 khi ra ca mà chưa vào ca). */
export type AttendanceScanned = {
  planId: string;
  planCode: string;
  action: PlanAttendanceAction;
  at: string;
  message: string;
  messageCode: string;
  /** Cảnh báo kèm theo, ví dụ "Thiếu 1 người". */
  warning?: string | null;
  /** Cách nơi điểm danh bao xa lúc quét, mét; null khi không có vị trí. */
  distanceMeters?: number | null;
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
  /** Tài khoản của người này đã liên kết Zalo. Backend cũ không gửi. */
  zaloLinked?: boolean;
  /** Phân công của người đã xác nhận trong ngày của kế hoạch; dùng để vào ca, ra ca. */
  assignmentId: string | null;
  rowVersion: string;
  /** Giờ vào, giờ ra đã ghi trong ngày của kế hoạch và cách ghi. Backend cũ không gửi. */
  checkInAt?: string | null;
  checkOutAt?: string | null;
  checkInMethod?: AttendanceMethod | null;
  checkOutMethod?: AttendanceMethod | null;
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
  /** Thả giống: đợt ươm lấy giống để thả; null với kế hoạch cũ và loại việc khác. */
  sourceNurseryBatch: PlanBatchRef | null;
  /** Số lượng dự kiến: số mảnh giống sẽ thả (Thả giống) hoặc lấy từ lô giống (Ươm Bắt đầu, theo đơn vị của lô); null với loại khác. */
  expectedQuantity: number | null;
  /** Ươm giống: việc của kế hoạch; null với kế hoạch cũ và loại việc khác. */
  nurseryAction: NurseryAction | null;
  /** Ươm Bắt đầu: lô giống lấy giống. */
  sourceSeedLot: PlanSeedLotRef | null;
  product: PlanProductRef | null;
  /** Kế hoạch xong bằng tay (Chăm sóc đợt ươm, Việc khác); loại khác xong khi lưu ghi nhận. */
  allowManualComplete: boolean;
  /** Chỉ Việc khác. */
  jobType: PlanJobTypeRef | null;
  workShift: PlanShiftRef | null;
};

export type PlanResponsible = { accountId: string; name: string; isCaller: boolean };

/** Cảnh báo khi chọn người mời: nghỉ phép đã duyệt hoặc đã có việc ở nơi khác; không bao giờ chặn. */
export type PlanAvailability = { employeeId: string; onLeave: boolean; checkedIn: boolean; planId: string | null; place: string | null };

/**
 * Tạo kế hoạch (`POST api/work-day-plans`): Thả giống, Ươm giống, Việc khác, và Thu hoạch cho yêu cầu mua. Trường không dùng cho loại việc
 * đang tạo phải là null, máy chủ trả 400 nếu có.
 */
export type CreateWorkDayPlan = {
  kind: PlanKind;
  /** Bắt buộc với kế hoạch Thu hoạch: yêu cầu mua đang chờ phản hồi mà kế hoạch thu cho. */
  purchaseRequestId: string | null;
  workDate: string;
  startsAt: string | null;
  expectedEndAt: string | null;
  /** Bắt buộc với Ươm giống và Việc khác; Thả giống và Thu hoạch lấy vùng theo bè. */
  zoneId: string | null;
  /** Bắt buộc với Thả giống và Thu hoạch; Việc khác không bắt buộc (bè đang dùng của vùng); null với Ươm giống. */
  raftId: string | null;
  /** Bắt buộc với Việc khác (một dòng của `other-job-options`), null với loại khác. */
  jobTypeId: string | null;
  /**
   * Ca làm việc đang dùng áp dụng cho vùng; không bắt buộc, mọi loại việc. Giờ bắt đầu và giờ xong để trống thì máy chủ lấy theo ca (ca qua
   * đêm xong ngày hôm sau); phút nghỉ của ca trừ khi tính công, và mã vào ca của kế hoạch chỉ quét được trong khung giờ vào ca của ca.
   */
  workShiftId: string | null;
  /** Bắt buộc với Ươm giống, null với loại khác. */
  nurseryAction: NurseryAction | null;
  /** Ươm giống Chăm sóc hoặc Hoàn tất: đợt ươm đang ươm của vùng. */
  nurseryBatchId: string | null;
  /** Thả giống: đợt ươm đã xong còn giống, cùng vùng với bè. */
  sourceNurseryBatchId: string | null;
  /** Ươm giống Bắt đầu: lô giống còn tồn kho. */
  sourceSeedLotId: string | null;
  /** Thả giống (mảnh) và Ươm giống Bắt đầu (đơn vị của lô): lớn hơn 0, tối đa 3 số lẻ, không quá phần còn lại; null với loại khác. */
  expectedQuantity: number | null;
  responsibleAccountId: string | null;
  requiredPeople: number;
  note: string | null;
  clientOperationId: string;
};

/**
 * Một bè đang dùng của vùng cho kế hoạch Thả giống. `canSeed` false thì `reason` là câu tiếng Việt của máy chủ (NO_SEED_LOT: vùng chưa có
 * giống cùng loại hàu; NO_FREE_LANE: bè hết làn để thả). `cycleProductId`: loại hàu chu kỳ đang mở của bè nuôi, bè chỉ nhận đợt ươm cùng
 * loại; null khi bè chưa có chu kỳ mở (nhận đợt ươm nào cũng được).
 */
export type PlanSeedingRaft = {
  id: string;
  code: string;
  canSeed: boolean;
  reasonCode: "NO_SEED_LOT" | "NO_FREE_LANE" | null;
  reason: string | null;
  cycleProductId: string | null;
  cycleProductName: string | null;
};

/** Đợt ươm đã xong còn giống của vùng: `available` = số mảnh còn (`piecesLeft`) trừ phần các kế hoạch Thả giống khác đang giữ, tối đa kế hoạch mới lấy được. */
export type PlanSeedingBatch = {
  id: string;
  code: string;
  readyOn: string | null;
  piecesLeft: number;
  reservedByPlans: number;
  available: number;
  kindProductId: string | null;
  kindName: string | null;
};

/** `GET api/work-day-plans/seeding-options?zoneId=&date=`: vùng có giống để thả không, các bè và các đợt ươm nguồn. */
export type PlanSeedingOptions = { zoneId: string; hasSeedLots: boolean; rafts: PlanSeedingRaft[]; batches: PlanSeedingBatch[] };

/** `GET api/work-day-plans/seed-lot-options?zoneId=`: lô giống còn tồn kho cho kế hoạch Ươm Bắt đầu; `available` = tồn kho trừ phần các kế hoạch ươm khác đang giữ. */
export type PlanSeedLotOption = {
  id: string;
  code: string;
  itemName: string | null;
  supplierName: string | null;
  unit: string;
  productId: string | null;
  productName: string | null;
  onHand: number;
  reservedByPlans: number;
  available: number;
};

/** Đợt ươm đang ươm của vùng (`GET api/nursery-batches?status=nursing`), cho kế hoạch Ươm Chăm sóc hoặc Hoàn tất. Chỉ các trường app dùng. */
export type PlanNursingBatch = { id: string; code: string; itemName: string | null; productName: string | null; startDate: string; quantityIn: number; unit: string };
export type PlanNursingBatchPage = { items: PlanNursingBatch[]; total: number };

/** Nơi làm điền sẵn khi mở form tạo kế hoạch từ một bản ghi khác (đợt ươm, bè): vùng, việc ươm và đợt ươm (nguồn giống khi Thả giống). */
export type WorkDayPlanPlace = { zoneId: string | null; nurseryAction: NurseryAction | null; nurseryBatchId: string | null };

export type OutsiderBody ={ people: number; ratePerSession: number; payeeName: string | null; note: string | null };
export type DeadlineMinutes = 15 | 30 | 60;

/** Sửa kế hoạch (`PUT api/work-day-plans/{id}`): như khi tạo, không đổi loại việc và không đổi yêu cầu mua. */
export type UpdateWorkDayPlan = Omit<CreateWorkDayPlan, "purchaseRequestId" | "clientOperationId"> & { rowVersion: string };

/** Trả tiền một dòng người thuê ngoài (`POST .../outsiders/{id}/pay`): máy chủ lập phiếu chi đúng thành tiền của dòng. Tài khoản chỉ gửi khi chuyển khoản. */
export type PayOutsiderBody = { method: "Cash" | "BankTransfer"; cashAccountId: string | null; note: string | null };
