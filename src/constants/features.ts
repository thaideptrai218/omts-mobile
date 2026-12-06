import type { Feature, FeatureKey } from "@/models/Navigation";

export const FEATURES = {
  workPlans: { title: "Hôm nay", icon: "zi-calendar", description: "Kế hoạch ngày làm của vùng: mời người, chấm công và ghi nhận công việc trong ngày." },
  myWork: { title: "Công việc của tôi", icon: "zi-calendar", description: "Lịch làm việc, phân công, mã chấm công, giờ làm và nghỉ phép cá nhân." },
  leaveRequests: { title: "Duyệt nghỉ phép", icon: "zi-user-check", description: "Phản hồi yêu cầu nghỉ phép của nhân viên." },
  attendanceSettings: { title: "Cài đặt chấm công", icon: "zi-clock-1", description: "Loại việc, giờ nghỉ và làm tròn giờ công." },
  zones: {
    title: "Vùng nuôi",
    icon: "zi-location",
    description: "Xem các vùng nuôi, bè và hàng bè, giấy tờ pháp lý của từng vùng.",
  },
  cycles: {
    title: "Chu kỳ nuôi",
    icon: "zi-calendar",
    description: "Theo dõi các chu kỳ nuôi từ lúc thả giống đến khi thu hoạch.",
  },
  seeding: {
    title: "Thả giống",
    icon: "zi-plus-circle",
    description: "Ghi nhận lô giống nhận về và các lần thả giống xuống bè.",
  },
  cultivationLog: {
    title: "Nhật ký nuôi",
    icon: "zi-edit-text",
    description: "Ghi lại công việc hằng ngày trên bè: vệ sinh, san thưa, kiểm tra hàu.",
  },
  water: {
    title: "Chỉ số nước",
    icon: "zi-poll",
    description: "Nhập và xem độ pH, độ mặn đo được tại từng vùng nuôi, cảnh báo khi vượt ngưỡng.",
  },
  raftMaterials: {
    title: "Chi phí vật tư bè",
    icon: "zi-list-2",
    description: "Chi phí phao, dây, lồng và vật tư khác đã nhập cho từng bè.",
  },
  assignments: {
    title: "Phân công và chấm công",
    icon: "zi-members",
    description: "Giao việc cho nhân công theo vùng, bè và ca làm, ghi giờ vào và ra ca.",
  },
  attendance: {
    title: "Chấm công",
    icon: "zi-clock-1",
    description: "Chấm công vào ca, ra ca và xem lịch sử chấm công.",
  },
  schedule: {
    title: "Lịch làm việc",
    icon: "zi-calendar-solid",
    description: "Xem các việc được giao trong ngày và trong tuần.",
  },
  harvestPlans: {
    title: "Kế hoạch thu hoạch",
    icon: "zi-calendar",
    description: "Nhận kế hoạch thu hoạch của đơn, ghi nhận thu từng bè thành lô chờ cân, rồi bàn giao cho Chủ HTX.",
  },
  portWeighing: {
    title: "Cân tại cảng",
    icon: "zi-inbox",
    description: "Cân từng lồng của lô vừa thu cho đơn, mỗi lồng lưu ngay, xong bấm Hoàn tất để lấy tổng kg của phiếu; thương lái khớp và đồng ý rồi thì chốt phiếu.",
  },
  customerOrders: {
    title: "Đơn đặt hàng",
    icon: "zi-note",
    description: "Tạo đơn cho khách lẻ hoặc thay khách có hồ sơ, xem hàng đã đặt, tiền và tiến độ giao của từng đơn.",
  },
  salesOrders: {
    title: "Yêu cầu mua",
    icon: "zi-note",
    description: "Nhận yêu cầu mua theo số lồng và phản hồi cho thương lái.",
  },
  salesProducts: { title: "Sản phẩm bán", icon: "zi-list-2", description: "Danh mục sản phẩm để thương lái đặt mua theo số lồng." },
  receivables: {
    title: "Công nợ",
    icon: "zi-poll-solid",
    description: "Xem công nợ của từng thương lái và các khoản đến hạn.",
  },
  receipts: {
    title: "Phiếu thu",
    icon: "zi-file",
    description: "Lập phiếu thu và phân bổ tiền thu vào các đơn bán.",
  },
  reconcile: {
    title: "Tiền chờ xác nhận",
    icon: "zi-retry",
    description: "Xác nhận các khoản tiền thương lái đã trả (tiền mặt ở cảng hoặc chuyển khoản) đang chờ kiểm tra.",
  },
  refunds: {
    title: "Hoàn tiền",
    icon: "zi-recall",
    description: "Xử lý hoàn tiền cho thương lái sau khiếu nại hoặc điều chỉnh đơn.",
  },
  costs: {
    title: "Chi phí",
    icon: "zi-list-1",
    description: "Ghi nhận chi phí giống, vật tư, nhân công theo vùng nuôi.",
  },
  staff: {
    title: "Nhân sự",
    icon: "zi-group",
    description: "Quản lý nhân viên, nhân công thời vụ và nhà thầu.",
  },
  reports: {
    title: "Báo cáo sản lượng",
    icon: "zi-more-grid",
    description: "Sản lượng thu hoạch theo vùng, bè, chu kỳ và lô hàu.",
  },
  orders: {
    title: "Mua hàng của tôi",
    icon: "zi-note",
    description: "Đặt mua theo số lồng, xem phản hồi của HTX và hủy yêu cầu.",
  },
  payment: {
    title: "Thanh toán",
    icon: "zi-check-circle-solid",
    description: "Chọn hóa đơn còn nợ rồi chuyển khoản, xác nhận trên trang thanh toán của Zalo.",
  },
  weighSlips: {
    title: "Phiếu cân",
    icon: "zi-file",
    description: "Cân từng lồng cùng HTX ở cảng, khớp từng lồng rồi đồng ý số cân để HTX chốt và lập hóa đơn.",
  },
  myInvoices: {
    title: "Hóa đơn của tôi",
    icon: "zi-note",
    description: "Xem hóa đơn mua hàu, kg từng lồng, số tiền còn nợ và nguồn gốc hàng đã mua.",
  },
  pickup: {
    title: "Lịch nhận hàng",
    icon: "zi-calendar",
    description: "Xem giờ và địa điểm nhận hàng đã hẹn với HTX.",
  },
  claims: {
    title: "Khiếu nại",
    icon: "zi-warning-circle",
    description: "Gửi và theo dõi khiếu nại chất lượng của hàng đã mua.",
  },
  accounts: {
    title: "Tài khoản",
    icon: "zi-user-settings",
    description: "Tạo, khóa và xác minh tài khoản người dùng.",
  },
  permissions: {
    title: "Vai trò",
    icon: "zi-shield-solid",
    description: "Các vai trò và quyền trên từng chức năng; gán vai trò theo vùng ở màn Tài khoản.",
  },
  auditLog: {
    title: "Lịch sử thao tác",
    icon: "zi-list-1",
    description: "Xem lịch sử thao tác quan trọng trong hệ thống.",
  },
  broadcast: {
    title: "Gửi thông báo",
    icon: "zi-notif-ring",
    description: "Gửi thông báo cho nhân viên hoặc thương lái.",
  },
  settings: {
    title: "Cài đặt",
    icon: "zi-setting",
    description: "Cấu hình chung của hệ thống.",
  },
  suppliers: {
    title: "Nhà cung cấp",
    icon: "zi-user-circle",
    description: "Danh sách nhà cung cấp giống, vật tư và công nợ với từng nhà cung cấp.",
  },
  purchases: {
    title: "Phiếu nhập",
    icon: "zi-file",
    description: "Phiếu nhập giống, vật tư và chi phí nhập hàng: hoàn tất, hủy, ghi thanh toán cho nhà cung cấp.",
  },
  supplierPayments: {
    title: "Trả tiền nhà cung cấp",
    icon: "zi-check-circle-solid",
    description: "Các lần trả tiền cho nhà cung cấp.",
  },
  inputItems: {
    title: "Danh mục vật tư",
    icon: "zi-list-2",
    description: "Danh mục con giống, vật tư bè và vật tư khác dùng khi nhập hàng.",
  },
  inputUses: {
    title: "Xuất dùng vật tư",
    icon: "zi-inbox",
    description: "Phiếu lấy giống, vật tư trong kho ra dùng cho một bè: kho trừ số lượng khi phiếu hoàn thành.",
  },
  traderRequests: {
    title: "Duyệt thương lái",
    icon: "zi-user-check",
    description: "Duyệt yêu cầu tài khoản thương lái gửi từ Zalo.",
  },
  cooperative: {
    title: "Hồ sơ HTX",
    icon: "zi-home",
    description: "Tên, mã số thuế, địa chỉ, người đại diện và ngành nghề của HTX.",
  },
  customers: { title: "Khách hàng", icon: "zi-group", description: "Hồ sơ khách hàng và thương lái, gộp hồ sơ trùng." },
  materialUsage: { title: "Vật tư sử dụng", icon: "zi-list-2", description: "Phao, dây và vật tư đã dùng để sửa bè." },
  harvestSettings: { title: "Cài đặt lô hàu", icon: "zi-setting", description: "Số kg trung bình mỗi lồng và số ngày tự đóng lô." },
  bankAccount: { title: "Tài khoản nhận tiền", icon: "zi-check-circle", description: "Tài khoản ngân hàng nhận tiền chuyển khoản của hóa đơn." },
  lotTrace: {
    title: "Truy vết lô hàu",
    icon: "zi-search",
    description: "Tìm một lô hàu, xem thả giống từ đâu và đã bán cho ai; công bố hoặc thu hồi thông tin nguồn gốc của lô.",
  },
  trace: {
    title: "Truy xuất",
    icon: "zi-qrline",
    description: "Tra cứu nguồn gốc một lô hàu bằng mã QR hoặc mã lô.",
  },
} satisfies Record<string, Feature>;

/** Một dòng ngắn dưới tên chức năng trong danh sách. Câu giải thích đầy đủ là `description`, hiện ở trang của chức năng. */
export const FEATURE_HINTS: Record<keyof typeof FEATURES, string> = {
  workPlans: "Kế hoạch ngày làm của vùng",
  myWork: "Lịch làm, mã chấm công",
  leaveRequests: "Ai xin nghỉ ngày nào",
  attendanceSettings: "Giờ nghỉ, làm tròn giờ",
  zones: "Bè, hàng bè, giấy tờ",
  cycles: "Từ thả giống đến thu hoạch",
  seeding: "Lô giống, lần thả",
  cultivationLog: "Việc hằng ngày trên bè",
  water: "Độ pH, độ mặn",
  raftMaterials: "Tiền phao, dây, lồng",
  assignments: "Giao việc, ghi giờ làm",
  attendance: "Vào ca, ra ca",
  schedule: "Việc trong ngày, trong tuần",
  harvestPlans: "Thu từng bè theo đơn",
  portWeighing: "Số cân khi giao hàu",
  customerOrders: "Tạo đơn, xem đơn của khách",
  salesOrders: "Thương lái đặt lồng",
  salesProducts: "Hàng đang bán",
  receivables: "Thương lái còn nợ",
  receipts: "Tiền đã thu",
  reconcile: "Tiền đã trả, chờ kiểm tra",
  refunds: "Trả lại tiền cho thương lái",
  costs: "Giống, vật tư, nhân công",
  staff: "Nhân viên, thời vụ",
  reports: "Sản lượng thu hoạch",
  orders: "Đặt số lồng, xem phản hồi",
  payment: "Trả công nợ",
  weighSlips: "Cân cùng HTX, đồng ý số cân",
  myInvoices: "Hóa đơn và số còn nợ",
  pickup: "Giờ và nơi nhận hàng",
  claims: "Gửi và theo dõi khiếu nại",
  accounts: "Tạo, khóa tài khoản",
  permissions: "Ai được làm việc gì",
  auditLog: "Ai đã làm gì, khi nào",
  broadcast: "Báo cho nhân viên, thương lái",
  settings: "Cấu hình chung",
  suppliers: "Danh sách và công nợ",
  purchases: "Giống, vật tư đã nhập",
  supplierPayments: "Các lần đã trả tiền",
  inputItems: "Con giống, phao, dây",
  inputUses: "Lấy vật tư trong kho cho bè",
  traderRequests: "Yêu cầu tài khoản mới",
  cooperative: "Tên, địa chỉ, mã số",
  customers: "Hồ sơ khách hàng",
  materialUsage: "Vật tư đã dùng sửa bè",
  harvestSettings: "Kg mỗi lồng, ngày đóng lô",
  bankAccount: "Tài khoản ngân hàng của HTX",
  lotTrace: "Giống từ đâu, bán cho ai",
  trace: "Xem nguồn gốc lô hàu",
};

/**
 * "Công việc của tôi" của nhân viên (`api/me/workforce`, `attendance-qr`, `leave-requests`) chỉ nhận phiên của app nhân viên, còn Mini App
 * đăng nhập bằng tài khoản nên mọi lần gọi đều bị từ chối. Để `false` thì ẩn chức năng, đường dẫn và lối vào từ thông báo; bật lại khi
 * backend nhận được phiên của nhân viên.
 */
export const EMPLOYEE_WORK_ENABLED = false;

/** Chức năng backend chưa có API: bản dev mở màn dữ liệu mẫu `/mock/<key>`, bản production mở trang "chưa có". */
export const MOCK_FEATURES: FeatureKey[] = ["broadcast", "pickup"];

/**
 * Chức năng đã có màn thật (nối API). Chức năng không có ở đây mở trang "chưa có" giải thích lý do
 * (xem docs/owner-features.md).
 */
export const FEATURE_ROUTES: Partial<Record<FeatureKey, string>> = {
  workPlans: "/manage/work-plans",
  myWork: "/account/work",
  assignments: "/manage/workforce",
  attendance: "/manage/workforce",
  schedule: "/account/work",
  leaveRequests: "/manage/leave-requests",
  attendanceSettings: "/manage/attendance-settings",
  orders: "/account/purchases",
  weighSlips: "/account/weighings",
  myInvoices: "/account/invoices",
  // Thanh toán từng hóa đơn còn nợ, mở từ "Hóa đơn của tôi".
  payment: "/account/invoices",
  cycles: "/manage/cycles",
  seeding: "/manage/cycles?for=seeding",
  cultivationLog: "/manage/cycles?for=logs",
  harvestPlans: "/manage/harvest-plans",
  portWeighing: "/manage/weighings",
  customerOrders: "/manage/sales-orders",
  salesOrders: "/manage/purchase-requests",
  salesProducts: "/manage/sales-products",
  zones: "/manage/zones",
  water: "/manage/water",
  raftMaterials: "/manage/raft-costs",
  suppliers: "/manage/suppliers",
  purchases: "/manage/purchases",
  costs: "/manage/purchases",
  supplierPayments: "/manage/supplier-payments",
  inputItems: "/manage/input-items",
  inputUses: "/manage/input-uses",
  staff: "/manage/employees",
  accounts: "/manage/accounts",
  permissions: "/manage/roles",
  cooperative: "/manage/cooperative",
  settings: "/manage/cooperative",
  traderRequests: "/account/trader-requests",
  lotTrace: "/manage/lot-trace",
  trace: "/trace",
  materialUsage: "/manage/material-usages",
  harvestSettings: "/manage/harvest-settings",
  customers: "/manage/customers",
  receivables: "/manage/customer-debts",
  receipts: "/manage/customer-payments/new",
  reconcile: "/manage/customer-payments/awaiting",
  refunds: "/manage/customer-payments/pay-back",
  bankAccount: "/manage/bank-account",
  claims: "/account/claims",
  reports: "/manage/reports",
  auditLog: "/manage/audit-log",
};
