/*
 * Kế hoạch thu hoạch (KHT) theo `api/harvest-plans` của backend. Chủ HTX lập kế hoạch từ đơn (web hoặc điện thoại): mỗi dòng là một bè với số lồng
 * dự kiến, số người cần và người phụ trách; lưu xong mỗi dòng có một kế hoạch ngày làm để mời người. Mọi bè đủ người thì Chủ HTX chốt kế hoạch;
 * người thu ghi nhận từng bè, chọn luống lúc ghi nhận; ghi nhận của dòng tạo một lô "Chờ cân", lô đó cân từng lồng ở "Cân tại cảng". Kế hoạch tự
 * hoàn thành khi mọi bè xong (bỏ nhận, bàn giao và hoàn thành bằng tay).
 */

/** Nút người dùng được bấm trên kế hoạch, do backend quyết (`allowedActions`). Receive, HandOver, Finish, Assign không còn được trả. */
export type HarvestPlanAction = "Edit" | "Assign" | "Finish" | "Cancel" | "Harvest" | "SkipLane" | "Receive" | "HandOver" | "Confirm";

/** Ai thu: Quản lý vùng của các vùng trong kế hoạch, hoặc Chủ HTX tự thu (không có bước nhận và bàn giao). */
export type HarvestPlanExecutor = "ZoneManager" | "Owner";

export type HarvestPlanLaneState = "Planned" | "Harvested" | "Skipped";

/** Dòng còn chờ thu, đã có lô, hoặc xong vì mọi luống đều "Không thu". */
export type HarvestPlanLineState = "Open" | "Harvested" | "Skipped";

export type HarvestPlanZone = { id: string; code: string; name: string };

export type HarvestPlanProduct = { id: string; code: string; name: string; sizeMinCm: number | null; sizeMaxCm: number | null };

export type HarvestPlanOrder = { id: string; code: string; statusId: number; status: string; customer: { id: string; code: string; name: string } | null;
  /** Yêu cầu mua của đơn chưa được nhận: phải nhận trước khi chốt kế hoạch. */
  unacceptedRequestCode?: string | null };

/** "Cân và giao hàng": một đơn của kế hoạch với số kg đặt, số kg đã cân trên các lô của kế hoạch và các hóa đơn đã lập. */
export type HarvestPlanOrderOverview = {
  orderId: string;
  orderCode: string;
  customer: { id: string; code: string; name: string } | null;
  inPlan: boolean;
  orderedKg: number;
  weighedKg: number;
  invoiceCodes: string[];
  canInvoice: boolean;
};

export type HarvestPlanPerson = { id: string; name: string };

export type HarvestPlanLane = {
  laneId: string;
  laneNumber: number;
  state: HarvestPlanLaneState;
  lotCode: string | null;
  skippedAt: string | null;
  skippedBy: HarvestPlanPerson | null;
  skipReason: string | null;
};

/** Lô đã ghi từ dòng kế hoạch. */
export type HarvestPlanLot = { id: string; lotCode: string; cageCount: number; estimatedKg: number; harvestedAt: string };

export type HarvestPlanLine = {
  id: string;
  lineNumber: number;
  raftId: string;
  raftCode: string;
  zone: HarvestPlanZone;
  expectedProduct: HarvestPlanProduct | null;
  expectedCageCount: number | null;
  note: string | null;
  state: HarvestPlanLineState;
  lot: HarvestPlanLot | null;
  lanes: HarvestPlanLane[];
  /** Ghi nhận thu và bỏ luống được ngay lúc này (người dùng vẫn cần quyền ghi thu hoạch của vùng). */
  canHarvest: boolean;
  locked: boolean;
  /** Ngày hàu của bè dự kiến đủ ngày thu; chỉ để nhắc trước khi thu sớm, không chặn. */
  expectedHarvestDate: string | null;
  /** Kế hoạch ngày làm của người thu bè này (mỗi dòng KHT một kế hoạch); không có với kế hoạch cũ. */
  workPlan?: HarvestLineWorkPlan | null;
};

/** Kế hoạch ngày làm của một dòng: số người cần, số người đã có (đã đồng ý cộng người thuê ngoài), đủ người chưa. */
export type HarvestLineWorkPlan = {
  id: string;
  code: string;
  /** Staffing (chưa đủ người), Ready (đủ người), Locked (đã chốt người), InProgress, Completed, Cancelled. */
  status: string;
  requiredPeople: number;
  present: number;
  missing: number;
  full: boolean;
  responsible: HarvestPlanPerson | null;
};

export type HarvestPlanProgress = { lines: number; linesDone: number; lanes: number; lanesHarvested: number; lanesSkipped: number };

export type HarvestPlan = {
  id: string;
  code: string;
  statusId: number;
  status: string;
  executor: HarvestPlanExecutor;
  zones: HarvestPlanZone[];
  plannedAt: string;
  note: string | null;
  createdBy: HarvestPlanPerson | null;
  assignedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  lines: HarvestPlanLine[];
  orders: HarvestPlanOrder[];
  progress: HarvestPlanProgress;
  allowedActions: HarvestPlanAction[];
  rowVersion: string;
  staffing?: HarvestPlanStaffing | null;
  /** Rỗng khi người dùng không được xem phiếu cân. */
  orderOverview?: HarvestPlanOrderOverview[];
};

/** Người của các bè cộng lại so với số người cần; `ready` false là còn bè thiếu người, chưa chốt và chưa nhận đơn được. */
export type HarvestPlanStaffing = {
  requiredPeople: number | null;
  confirmed: number;
  invited: number;
  declined: number;
  external: number;
  missing: number;
  ready: boolean;
};

/** Một dòng của danh sách kế hoạch (`GET api/harvest-plans`). */
export type HarvestPlanListItem = {
  id: string;
  code: string;
  statusId: number;
  status: string;
  executor: HarvestPlanExecutor;
  zones: HarvestPlanZone[];
  plannedAt: string;
  note: string | null;
  raftCodes: string[];
  orders: HarvestPlanOrder[];
  progress: HarvestPlanProgress;
  rowVersion: string;
  expectedCageCount: number | null;
  staffing?: HarvestPlanStaffing | null;
};

/** Kế hoạch người dùng đang thực hiện được (`GET api/harvest-plans/assigned`): đã giao, đã nhận hoặc đang thu. */
export type HarvestPlansToHarvest = { plans: HarvestPlan[] };

export type HarvestPlanSaved = { plan: HarvestPlan; message: string; messageCode: string };

/** Một bè còn thiếu người khi chốt kế hoạch (chi tiết `plans` của lỗi CONFIRM_SHORT): kế hoạch ngày làm của bè, số người cần, đã có và còn thiếu. */
export type ShortWorkDayPlan = { planId: string; planCode: string; raftCode: string | null; required: number; present: number; missing: number };

/** Luống của một bè khi lập kế hoạch: còn trống, đang chờ trong kế hoạch khác, hoặc đã thu trong chu kỳ. */
export type EligibleLane = { laneId: string; laneNumber: number; state: "Free" | "InAnotherPlan" | "Harvested"; planCode: string | null };

/** Bè lập kế hoạch thu được (`GET api/harvest-plans/eligible-rafts`): đang nuôi, có luống thu được; `product` là sản phẩm chu kỳ đang nuôi. */
export type EligibleRaft = {
  raftId: string;
  raftCode: string;
  zone: HarvestPlanZone;
  product: HarvestPlanProduct | null;
  lanes: EligibleLane[];
  expectedHarvestDate: string | null;
};

export type EligibleRafts = { rafts: EligibleRaft[] };

/** Sản phẩm của đơn với số lồng backend đã quy ra (null khi sản phẩm không có đơn vị Lồng). */
export type HarvestPlanDraftProduct = {
  productId: string;
  productCode: string;
  productName: string;
  unitName: string;
  quantity: number;
  expectedCageCount: number | null;
};

/** Mẫu kế hoạch mới từ một đơn (`GET api/harvest-plans/order-draft/{orderId}`): giờ nhận hàng của đơn và các sản phẩm. */
export type HarvestPlanOrderDraft = { salesOrder: HarvestPlanOrder; plannedAt: string | null; products: HarvestPlanDraftProduct[] };

/** Một dòng gửi lên khi lưu kế hoạch: một bè, không kèm luống (luống chọn lúc ghi nhận thu, như bản web). */
export type SaveHarvestPlanLine = {
  /** Chỉ có khi sửa một bè đã có trong kế hoạch. */
  id?: string;
  raftId: string;
  laneNumbers: number[];
  expectedCageCount: number | null;
  note: string | null;
  requiredPeople: number;
  responsibleAccountId?: string;
};

/** Tạo kế hoạch (`POST api/harvest-plans`): mã để trống thì backend cấp KHT tiếp theo. */
export type SaveHarvestPlan = { code: null; plannedAt: string; note: string | null; salesOrderIds: string[]; lines: SaveHarvestPlanLine[] };

/** Một dòng đang có gửi lại khi sửa kế hoạch: luống rỗng, số người và người phụ trách null là giữ nguyên. */
export type KeptHarvestPlanLine = {
  id: string;
  raftId: string;
  laneNumbers: number[];
  expectedCageCount: number | null;
  note: string | null;
  requiredPeople: null;
  responsibleAccountId: null;
};

/**
 * Sửa kế hoạch (`PUT api/harvest-plans/{id}`), thay toàn bộ: dòng không gửi lại là bị gỡ. `plannedAt` gửi lại đúng chuỗi server trả khi không dời lịch; dòng đã có lô hoặc đã bỏ luống
 * phải y nguyên.
 */
export type UpdateHarvestPlan = {
  code: string;
  plannedAt: string;
  note: string | null;
  salesOrderIds: string[];
  lines: (KeptHarvestPlanLine | SaveHarvestPlanLine)[];
  rowVersion: string;
};

/** Ngày ("2026-11-30") và giờ ("07:00") theo giờ HTX. */
export type PlanDayTime = { day: string; time: string };

/** Một dòng trên form lập kế hoạch: chữ người dùng gõ, kiểm tra lúc lưu. */
export type HarvestPlanLineDraft = {
  key: string;
  raftId: string;
  cages: string;
  /** Người dùng đã tự gõ số lồng; chưa gõ thì ô lấy số gợi ý. */
  typed: boolean;
  people: string;
  responsible: string;
  /** Bè đã có trong kế hoạch đang sửa; dòng mới không có. */
  id?: string;
  note?: string;
};

/** Cần thu của một sản phẩm, cộng mọi đơn: số lồng (null khi có đơn không quy ra lồng được) và số lượng đặt bằng chữ. */
export type ProductNeed = { productId: string; productName: string; cages: number | null; quantity: string };

/** Phần kế hoạch lo được cho một sản phẩm: lồng đã thu, tổng (đã thu cộng dự kiến của bè chưa thu); `unknown` là có bè chưa ghi số dự kiến. */
export type PlanProvided = { harvested: number; total: number; unknown: boolean };

/** Một ô số lồng của form: chữ đã gõ (null là chưa gõ) và có nhận số gợi ý không. */
export type CageRow = { key: string; productId: string | null; typed: string | null; suggest: boolean };

/** Cần thu của các đơn đang gắn với kế hoạch. `closed` là mã các đơn đã hoàn thành, backend không quy ra lồng nữa nên không biết tổng. */
export type PlanOrderNeeds = { drafts: HarvestPlanOrderDraft[]; closed: string[] };

/** Đơn chọn để lập hay gắn vào kế hoạch; `planCode` là kế hoạch chưa hủy đang có của đơn (mỗi đơn chỉ một kế hoạch). */
export type OrderForPlan = { draft: HarvestPlanOrderDraft; planId: string | null; planCode: string | null };

/** Người đang phụ trách một chuyến, để chọn người khác cho kế hoạch mới. */
export type BusyLeads = { planCode: string; people: HarvestPlanPerson[] };

/** Nhân viên được phân công làm ở bè trong ngày, gợi ý làm người thu (`GET api/rafts/{id}/crew-suggestions`). */
export type HarvestCrewMember = { id: string; code: string | null; name: string; attendance: string | null };

export type HarvestCrewSuggestions = { raftId: string; raftCode: string; date: string; employees: HarvestCrewMember[] };

/**
 * Form ghi nhận thu một bè theo kế hoạch: luống thu (ít nhất một), luống thu hết (chọn luống là "Thu hết" sẵn; backend tự ghi phần còn lại của luống thu hết),
 * "% đã thu trong chuyến này" bắt buộc cho mỗi luống chưa thu hết, số lồng nguyên bắt buộc (lồng vơi vẫn tính là 1 lồng), người thu và ảnh (0 đến 3) không
 * bắt buộc. Không có kg ước tính: kg thật là số cân từng lồng.
 */
export type PlanHarvestDraft = {
  lanes: number[];
  finished: number[];
  /** Phần trăm đã thu trong chuyến của từng luống chưa thu hết, chữ người dùng gõ. */
  percents: Record<number, string>;
  cageCount: string;
  crew: string[];
  photos: Blob[];
};

/** Trạng thái hôm nay của một luống (BR-FARM-03). */
export type RaftLaneState = "NotSeeded" | "Growing" | "BeingHarvested" | "Harvested" | "OutOfService";

/**
 * Một luống của bè như màn ghi nhận thu cần (`GET api/rafts/{id}/harvest-lots`): `canHarvest` là chọn được cho lô mới ngay lúc này, `reasonCode` là lý do
 * không chọn được; `harvestedPercent` là phần của luống các lô trước đã thu trong chu kỳ, null khi chưa ai ghi phần trăm.
 */
export type RaftHarvestLane = {
  id: string;
  laneNumber: number;
  statusId: number;
  state: RaftLaneState;
  canHarvest: boolean;
  /** Luống đang thu và người dùng được hoàn tất thu hoạch luống đó. */
  canFinish?: boolean;
  reasonCode: string | null;
  isDamaged: boolean;
  isOutOfService: boolean;
  seededPercent: number;
  harvestedPercent: number | null;
};

/** Một lô đã thu ở bè, trên màn thu hoạch của bè. */
export type RaftHarvestLot = {
  id: string;
  lotCode: string;
  harvestDate: string;
  statusId: number;
  status: string;
  cageCount: number;
  estimatedKg: number;
  weighedKg: number | null;
  remainingKg: number;
};

/** Các luống của bè và cài đặt kg mỗi lồng, đọc khi mở form ghi nhận thu (chỉ lấy phần màn này dùng). */
export type RaftHarvestLanes = {
  raftId: string;
  raftCode: string;
  averageKgPerCage: number;
  canRecordHarvest: boolean;
  /** Chu kỳ đang mở của bè; null khi bè chưa nuôi. */
  cycle?: { id: string; startDate: string } | null;
  lanes: RaftHarvestLane[];
  /** Các lô đã thu của chu kỳ đang mở. */
  lots?: RaftHarvestLot[];
  harvestedCages?: number;
  harvestedKg?: number;
  targetYieldKg?: number | null;
};

/** Lô vừa ghi: đi tiếp sang cân lô. */
export type PlanHarvestSaved = { lot: { id: string; lotCode: string; cageCount: number; estimatedKg: number }; message: string; messageCode: string };
