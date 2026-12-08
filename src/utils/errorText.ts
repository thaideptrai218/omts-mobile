import type { ProblemDetails } from "@/models/ProblemDetails";
import { ApiError, isNetworkError, TimeoutError } from "@/services/errors";
import { FIELD, LINK, MESSAGES } from "@/constants/messages";
import { date, money } from "@/utils/format";

/** Tên trường backend gửi trong `field` của MSG01 (tiếng Anh) → tên hiện cho người dùng. */
const SERVER_FIELD: Record<string, string> = {
  // Nhận đơn cần kế hoạch ngày làm thu hoạch đủ người; đề xuất điều chỉnh không còn được khi đã lập kế hoạch (quyết định 29/11/2026).
  "Work plan": "Kế hoạch ngày làm thu hoạch đủ người",
  "Work plan required": "Cần tạo kế hoạch và chọn người phụ trách trước khi phân công",
  "Work plan already assigned": "Kế hoạch đã phân công hoặc mời nhân viên; không thể sửa nội dung ca",
  "Work plan already answered": "Kế hoạch đã có phản hồi",
  "Work plan mismatch": "Bè, ngày và loại việc phải khớp kế hoạch đã duyệt",
  "Plan responsible": "Người phụ trách phải có quyền phân công tại vùng này",
  // Kế hoạch ngày làm (`api/work-day-plans`).
  "Required people": "Số người cần (từ 1 đến 500)",
  "Starts at": "Giờ bắt đầu (phải trong ngày làm)",
  "Expected end at": "Giờ dự kiến xong (phải sau giờ bắt đầu)",
  "Nursery batch": "Lô ươm",
  "Deadline minutes": "Hạn trả lời (15, 30 hoặc 60 phút)",
  Answer: "Câu trả lời (nhận việc hoặc từ chối)",
  Accept: "Câu trả lời (nhận việc hoặc từ chối)",
  "Work day plan": "Kế hoạch ngày làm",
  People: "Số người (từ 1 đến 500)",
  "Rate per session": "Tiền công mỗi buổi (số nguyên, không âm)",
  "Payee name": "Tên người nhận tiền",
  "Requested cages": "Số lồng đặt mua",
  "Accepted cages": "Số lồng chấp nhận (không quá số đã thống nhất)",
  "Price per kg": "Giá mỗi kg (số đồng lớn hơn 0)",
  "Proposed cages": "Số lồng đề xuất (không quá số đang đặt)",
  "Proposed price per kg": "Giá mỗi kg đề xuất",
  "Proposed pickup date": "Ngày nhận đề xuất (từ hôm nay, không trước ngày thu hoạch)",
  Proposal: "Điều chỉnh (cần khác số lồng, giá hoặc ngày nhận hiện tại)",
  Counter: "Điều chỉnh gửi lại (giống đề xuất của HTX thì bấm Đồng ý)",
  "Pickup date": "Ngày nhận hàng",
  "Pay later": "Cho trả sau",
  "Start date": "Ngày bắt đầu nuôi",
  "Expected seed quantity": "Lượng giống dự kiến",
  "Expected harvest date": "Ngày dự kiến thu hoạch",
  "Target yield": "Sản lượng mục tiêu",
  "Cultivation cycle": "Chu kỳ nuôi",
  "Seeding date": "Ngày thả giống",
  "Seed lot": "Lô giống",
  // Dùng chung cho lượng giống khi thả giống và số lượng vật tư sửa bè.
  "Quantity": "Số lượng",
  "Seeding session": "Phiên thả giống",
  "Visit date": "Ngày đi bè",
  // Ảnh bè của nhật ký nuôi và ảnh của khiếu nại: JPEG hoặc PNG, tối đa 10 MB mỗi ảnh.
  "Photos": "Ảnh (JPEG hoặc PNG, tối đa 10 MB mỗi ảnh)",
  "Cultivation log": "Nhật ký nuôi",
  "Assessment": "Đánh giá chu kỳ",
  "Product": "Sản phẩm",
  "Unit price": "Giá bán mỗi kg",
  "Product unavailable": "Sản phẩm đã ngừng bán hoặc ngoài thời gian bán",
  "Customer profile": "Hồ sơ thương lái",
  "Client operation": "Lần gửi yêu cầu",
  "Purchase request status": "Trạng thái yêu cầu mua",
  "Purchase request": "Yêu cầu mua",
  "Answered purchase request": "Yêu cầu đã được phản hồi hoặc đã hủy",
  "Work date": "Ngày làm việc",
  "Staffing capacity": "Số lồng và năng suất nhân viên",
  "Shift invitations": "Danh sách nhân viên được mời ca",
  "Staffing plan already sent": "Ca đã gửi không thể sửa; hãy giữ nguyên nội dung và mời thêm người",
  "Shift already answered": "Bạn đã phản hồi ca này",
  "Insufficient approved staff": "Chưa đủ nhân viên đồng ý ca để nhận đơn",
  "Employee unavailable": "Nhân viên không còn khả dụng cho ngày này (nghỉ phép, trùng ca hoặc tài khoản không hoạt động)",
  "Staffing already sufficient": "Ca đã đủ nhân viên đồng ý",
  "Staffing plan mismatch": "Số lồng và ngày nhận phải khớp ca đã gửi, ngày làm chưa được qua hạn",
  "Work assignment": "Phân công",
  "Job type": "Loại công việc",
  "Approved leave": "Nhân viên đã được duyệt nghỉ phép trong ngày này",
  "Attendance already recorded": "Ngày này đã ghi nhận chấm công, không thể thay phân công",
  "Attendance QR": "Mã QR chấm công (mã hết hạn hoặc không đúng nhân viên)",
  "Check-in time": "Giờ vào ca",
  "Check-out time": "Giờ ra ca",
  "Job change time": "Thời điểm đổi việc",
  "Crew not checked in": "Đội chưa có người vào ca",
  "Leave request": "Ngày nghỉ và lý do",
  "Response": "Phản hồi",
  "Attendance settings": "Giờ nghỉ và đơn vị làm tròn",
  "Locked payroll period": "Kỳ công đã gửi hoặc chốt lương, không đổi cài đặt được",
  "Effective date already used": "Ngày áp dụng đã có cài đặt",
  "Job type already exists": "Tên loại việc đã tồn tại",
  // Phân công, chấm công, yêu cầu của nhân viên (OMTS-132: LABOR-02, LABOR-04, LABOR-05, LABOR-10).
  "Date (today or later)": "Ngày làm việc (chỉ từ hôm nay trở đi, trước khi vào ca)",
  "Date (today only)": "Ngày làm việc (chỉ ghi giờ cho hôm nay)",
  Employees: "Danh sách nhân viên",
  "Check-in": "Giờ vào ca (phải trước giờ ra)",
  "Check-out": "Giờ ra ca (phải sau giờ vào)",
  "Start time": "Giờ bắt đầu (không được sau giờ hiện tại)",
  Days: "Ngày nghỉ (đến ngày không được trước từ ngày)",
  "Day (today or earlier)": "Ngày quên chấm công (hôm nay hoặc trước đó)",
  "Requested time": "Giờ cần ghi (không được sau giờ hiện tại)",
  Type: "Loại yêu cầu",
  Approved: "Quyết định duyệt",
  Period: "Khoảng ngày (tối đa 62 ngày)",
  "QR code": "Mã QR điểm danh (mã tự đổi sau vài chục giây, nhờ người phụ trách mở mã mới)",
  "Plan member": "Bạn chưa có tên trong kế hoạch ngày làm này (chưa nhận ca hoặc chưa được xác nhận)",
  // Cài đặt chấm công (LABOR-15) và loại việc (LABOR-11).
  "Break start": "Giờ bắt đầu nghỉ",
  "Break end": "Giờ hết nghỉ (phải sau giờ bắt đầu nghỉ)",
  "Rounding unit": "Đơn vị làm tròn",
  "Hourly rate": "Tiền công mỗi giờ (số nguyên lớn hơn 0)",
  "Location token": "Vị trí Zalo",
  "Display name": FIELD.displayName,
  Reason: FIELD.reason,
  Note: "Lời nhắn",
  "Phone number": "Số điện thoại",
  Email: "Email",
  Page: "Trang",
  "Page size": "Số dòng mỗi trang",
  // Các màn quản lý của Chủ HTX.
  Code: "Mã",
  Name: "Tên",
  "Full name": "Họ tên",
  Username: "Tên đăng nhập",
  Location: "Vị trí",
  Area: "Diện tích",
  Latitude: "Vĩ độ",
  Longitude: "Kinh độ",
  // Ranh giới vùng theo sơ đồ cấp phép (PUT api/zones/{id}/boundary).
  Boundary: "Ranh giới vùng (số khu, số điểm góc hoặc điểm trùng nhau)",
  "Boundary coordinates": "Tọa độ điểm góc (phải nằm trong Việt Nam)",
  "Boundary name": "Tên khu",
  "Boundary corners": "Tên điểm góc",
  Lanes: "Các hàng của bè",
  // Ghi nhận thu theo kế hoạch: luống thu hết phải nằm trong các luống của chuyến; phần trăm từng luống có lỗi riêng ở MSG01.
  "Finished lanes": "Luống thu hết (phải là luống đã chọn trong chuyến này)",
  LanePercent: "Phần trăm thu của từng luống",
  Size: "Kích thước",
  Notes: "Ghi chú",
  Description: "Mô tả",
  Unit: "Đơn vị",
  Group: "Nhóm",
  Status: "Trạng thái",
  Zone: "Vùng nuôi",
  "Working zones": "Vùng làm việc",
  Raft: "Bè",
  "Condition notes": "Ghi chú tình trạng",
  "Water measurement point": "Điểm đo nước",
  "Measured at": "Thời điểm đo",
  pH: "Độ pH",
  "pH minimum": "pH thấp nhất",
  "pH maximum": "pH cao nhất",
  Salinity: "Độ mặn",
  "Salinity minimum": "Độ mặn thấp nhất",
  "Salinity maximum": "Độ mặn cao nhất",
  "Record version": "Phiên bản bản ghi",
  RowVersion: "Phiên bản bản ghi",
  Photo: "Ảnh",
  From: "Từ ngày",
  To: "Đến ngày",
  "From date": "Từ ngày",
  "To date": "Đến ngày",
  "Document number": "Số giấy tờ",
  "Document type": "Loại giấy tờ",
  "Issuing authority": "Cơ quan cấp",
  Holder: "Người đứng tên",
  "Legal scope": "Phạm vi pháp lý",
  Supplier: "Nhà cung cấp",
  "Supplier type": "Loại nhà cung cấp",
  "Other contacts": "Liên hệ khác",
  Receipt: "Phiếu nhập",
  "Purchase receipt": "Phiếu nhập",
  "Receipt date": "Ngày nhập",
  Lines: "Dòng hàng",
  "Farming input item": "Vật tư",
  Amount: "Số tiền",
  "Amount paid now": "Số tiền trả ngay",
  "Discount amount": "Tiền chiết khấu",
  "Payment date": "Ngày trả",
  Method: "Hình thức trả",
  "Paid now method": "Hình thức trả",
  "Reference code": "Mã tham chiếu",
  "Return date": "Ngày trả hàng",
  "Returned quantity": "Số lượng trả",
  "Refund amount": "Tiền hoàn lại",
  "Debt reduction amount": "Tiền trừ công nợ",
  "Refund amount + Debt reduction amount": "Tổng tiền trừ công nợ và tiền hoàn lại",
  "Refund method": "Hình thức hoàn tiền",
  // Khiếu nại (BF-05.1): số tiền giảm lớn hơn 0, tối đa 50% tổng hóa đơn, đồng chẵn.
  "Price cut amount": "Số tiền giảm (lớn hơn 0, tối đa 50% tổng hóa đơn)",
  "Effective date": "Ngày hiệu lực",
  "Expiry date": "Ngày hết hạn",
  Zones: "Vùng áp dụng",
  File: "Tệp giấy tờ",
  "Cancel payments": "Hủy các lần trả tiền",
  Employee: "Nhân viên",
  Birthday: "Ngày sinh",
  Address: "Địa chỉ",
  Ward: "Phường/xã",
  "Other information": "Thông tin khác",
  "Bank account": "Tài khoản ngân hàng",
  "End date": "Ngày nghỉ",
  Account: "Tài khoản",
  Role: "Vai trò",
  "Role name": "Tên vai trò",
  "Zone-role pair": "Cặp vùng và vai trò",
  "Effective to": "Hiệu lực đến",
  "Tax code": "Mã số thuế",
  "Office address": "Địa chỉ trụ sở",
  "Legal representative": "Người đại diện pháp luật",
  Logo: "Logo",
  // Khách hàng và công nợ thương lái (CustomerEntries, CustomerMergeService, CustomerDebtAdjustmentService).
  Customer: "Khách hàng",
  "Second phone number": "Số điện thoại thứ hai",
  "Customer type": "Loại khách hàng",
  Gender: "Giới tính",
  "Birth date": "Ngày sinh",
  Facebook: "Facebook",
  Province: "Tỉnh/thành phố",
  "Company name": "Tên công ty",
  "Identity number": "Số CCCD",
  Bank: "Ngân hàng",
  "Bank account number": "Số tài khoản ngân hàng",
  "Customer profile to merge": "Hồ sơ cần gộp",
  "Occurred at": "Thời điểm điều chỉnh",
  // Phiếu thu, trả lại tiền, tài khoản nhận tiền (CustomerPaymentRules, ReceivingBankAccountRules).
  "Collected by": "Người nhận hoặc trả tiền",
  "Cash account": "Tài khoản của HTX",
  "Bank reference": "Mã giao dịch ngân hàng",
  "Paid at": "Thời điểm trả tiền (không được sau hiện tại)",
  Allocations: "Số tiền trừ vào các hóa đơn",
  Payments: "Danh sách khoản cần xác nhận",
  "Deduplication key": "Lần gửi phiếu",
  "Account number": "Số tài khoản",
  "Account holder name": "Tên chủ tài khoản",
  // Đơn đặt hàng (SalesOrderEntryReader, SalesOrderService).
  Source: "Nguồn đặt (người không phải Chủ HTX chỉ lập đơn tại cảng)",
  Discount: "Giảm giá (số đồng nguyên, không lớn hơn tiền hàng)",
  Total: "Tổng tiền của đơn",
  "Ordered at": "Thời gian đặt hàng (không được sau hiện tại)",
  "Received by": "Người nhận đặt",
  // Khiếu nại chất lượng (QualityClaimResponseService).
  Offer: "Cách xử lý đề xuất",
  Search: "Từ khóa tìm kiếm",
  "Sort by": "Cách sắp xếp",
  "Sort direction": "Chiều sắp xếp",
  "Idempotency key": "Mã chống gửi trùng",
  // Vật tư sửa bè, cài đặt lô hàu, báo cáo sản lượng, lịch sử thao tác.
  "Repair date": "Ngày sửa bè",
  "Repair reason": "Lý do sửa bè",
  Items: "Danh sách vật tư đã dùng",
  Item: "Vật tư",
  "Average kg per cage": "Số kg trung bình mỗi lồng",
  "Days before automatic close": "Số ngày tự đóng lô (từ 1 đến 365)",
  Grouping: "Cách gom số liệu",
  Person: "Người thao tác (chỉ chọn một)",
  Action: "Thao tác",
  "Record type": "Loại bản ghi",
  "Record code": "Mã bản ghi",
  // Cân từng lồng: lồng đã cân rồi; đã cân đủ lồng.
  Number: "Số lồng (lồng này đã được cân)",
  Cages: "Danh sách lồng (chưa có lồng nào, có lồng bị trùng, hoặc phiếu đã đầy)",
  // Phiếu cân: đơn gắn vào phiếu phải còn mở hoặc thuộc kế hoạch của lô; phiếu nhận lồng chuyển.
  "Sales order": "Đơn hàng (đơn đã đóng hoặc đã hủy thì không gắn được)",
  "Target sheet": "Phiếu nhận lồng",
  // Kế hoạch thu hoạch: đơn mới thêm phải còn mở.
  "Sales orders": "Đơn hàng của kế hoạch (đơn đã đóng hoặc đã hủy thì không thêm được; tối đa 20 đơn)",
};

/** Phần của một dòng bè trong kế hoạch thu hoạch. */
const PLAN_LINE_PART: Record<string, string> = {
  raft: "bè (bè đã ngừng sử dụng thì không thêm được)",
  lanes: "luống",
  cages: "số lồng dự kiến",
  note: "ghi chú (tối đa 500 ký tự)",
  responsible: "người phụ trách (Chủ HTX hoặc Quản lý vùng của bè)",
  "required people": "số người cần (từ 1 đến 500)",
};

const ORDER_LINE_PART: Record<string, string> = {
  product: "sản phẩm (phải đang bán)",
  unit: "đơn vị (phải là đơn vị của sản phẩm)",
  "unit price": "đơn giá (số đồng nguyên lớn hơn 0)",
  amount: "thành tiền (số lượng hoặc đơn giá quá lớn)",
  "VAT rate": "thuế suất GTGT",
};

/** Tên trường của MSG01, kể cả trường đánh số theo dòng ("Line 3 quantity", "Allocation 2"). */
function fieldName(d: ProblemDetails): string {
  const field = String(d.field ?? "");
  const line = /^Line (\d+) (item|quantity)$/.exec(field);
  if (line) return `Dòng ${line[1]}: ${line[2] === "item" ? "vật tư" : "số lượng"}`;
  // Dòng hàng của đơn đặt hàng.
  const orderLine = /^Line (\d+) (product|unit|unit price|amount|VAT rate)$/.exec(field);
  if (orderLine) return `Dòng ${orderLine[1]}: ${ORDER_LINE_PART[orderLine[2]]}`;
  // Dòng bè của kế hoạch thu hoạch, đánh số theo thứ tự trong kế hoạch.
  const planLine = /^Line (\d+) (raft|lanes|cages|note|responsible|required people)$/.exec(field);
  if (planLine) return `Bè thứ ${planLine[1]} của kế hoạch: ${PLAN_LINE_PART[planLine[2]]}`;
  // Lồng của phiếu cân, lồng thương lái báo sai và lý do HTX giữ số (chốt 02/12/2026).
  const cage = /^Cage (\d+)(?: (kg|note|answer|product))?$/.exec(field);
  if (cage) {
    const [, number, part] = cage;
    if (part === "kg") return `Số kg của lồng ${number} (lớn hơn 0, tối đa 3 số sau dấu phẩy)`;
    if (part === "note") return `Ghi chú của lồng ${number} (tối đa 500 ký tự)`;
    if (part === "answer") return `Lý do giữ số hoặc không cân của lồng ${number}`;
    if (part === "product") return `Loại hàu của lồng ${number}`;
    return `Lồng ${number} (không có trên phiếu cân)`;
  }
  if (/^Allocation \d+$/.test(field)) return "Số tiền trừ vào hóa đơn";
  return SERVER_FIELD[field] ?? "Thông tin đã nhập";
}

/**
 * Lý do từ chối của kế hoạch ngày làm (`reasonCode` của MSG-GEN-09): cổng vào ca, cổng ghi nhận và các thao tác nhân lực.
 * Câu nào cũng nói cách xử lý để người dùng biết làm gì tiếp.
 */
const PLAN_REASON: Record<string, string> = {
  PLAN_SHORT_OF_PEOPLE: "Kế hoạch chưa đủ người. Mời thêm người, thêm người thuê ngoài hoặc giảm số người cần rồi thử lại.",
  PLAN_REQUIRED: "Cần có kế hoạch ngày làm. Hãy tạo hoặc chọn kế hoạch của ngày và nơi này trong mục Hôm nay, thêm người vào kế hoạch rồi thử lại.",
  PLAN_CLOSED: "Kế hoạch đã hoàn thành hoặc đã hủy nên không thao tác thêm được.",
  PLAN_MISMATCH: "Kế hoạch không khớp loại việc hoặc nơi làm của bản ghi này. Hãy chọn đúng kế hoạch.",
  PLAN_FULL: "Kế hoạch đã đủ người nên không mời thêm được. Tăng số người cần nếu muốn mời thêm.",
  PAST_DAY: "Ngày làm đã qua nên không mời hay xác nhận thêm người được.",
  PLAN_STARTED: "Kế hoạch đang làm nên không đổi ngày hoặc nơi làm được.",
  PLAN_NOT_RUNNING: "Chỉ hoàn thành được kế hoạch đã đủ người và đã đến ngày làm.",
  HARVEST_FROM_PLAN: "Kế hoạch thu hoạch đi theo dòng của kế hoạch thu hoạch (KHT): tạo, đổi và hủy ở đó.",
  OUTSIDER_PAID: "Khoản người thuê ngoài này đã trả tiền nên không sửa hay xóa được.",
  OUTSIDER_VOUCHER: "Phiếu chi của khoản người thuê ngoài không hủy được.",
  ASSIGNMENT_ON_PLAN: "Phân công này thuộc một kế hoạch ngày làm. Hãy đổi trong kế hoạch.",
  // Nhân viên trả lời lời mời làm việc.
  NOT_PENDING: "Bạn đã nhận việc này, hoặc ngày làm đã qua, nên không từ chối hay trả lời lại được. Nếu bạn không đi được, hãy báo người phụ trách kế hoạch.",
  BUSY_ELSEWHERE: "Bạn đã có việc khác trùng giờ với kế hoạch này. Hãy gọi người phụ trách kế hoạch nếu muốn chuyển sang kế hoạch này.",
  CANNOT_ACCEPT: "Chưa nhận việc được vì kế hoạch này chưa nhận thêm bạn lúc này (ví dụ bạn đã chấm công việc khác hoặc kỳ lương đã chốt). Hãy báo người phụ trách kế hoạch.",
  // Chốt lịch và điểm danh theo nhiều kế hoạch trong ngày.
  PLAN_LOCKED: "Lịch đã chốt nên không mời hay xác nhận thêm người được. Hãy mở lại lịch trước.",
  PLAN_NOT_LOCKED: "Hãy chốt lịch trước: mã QR điểm danh và giao kế hoạch thu hoạch chỉ mở sau khi lịch đã chốt.",
  CONFIRM_SHORT: "Kế hoạch còn thiếu người. Hãy xác nhận nếu vẫn muốn chốt lịch.",
  STILL_CHECKED_IN: "Bạn chưa chấm công ra ở kế hoạch trước. Quét mã ra ca của kế hoạch đó trước, hoặc báo người phụ trách.",
  WRONG_PLAN: "Mã này là của kế hoạch khác, không phải kế hoạch bạn đang làm. Hãy quét đúng mã của kế hoạch bạn đang làm, hoặc báo người phụ trách.",
  // Điểm danh có kiểm tra vị trí: lần quét bị từ chối và phiên điểm danh của người phụ trách.
  LOCATION_REQUIRED: "Chưa lấy được vị trí. Hãy bật định vị trên điện thoại, cho phép app dùng vị trí rồi thử lại. Nếu vẫn không được, bạn gửi yêu cầu chấm công.",
  TOO_FAR: "Bạn đang quá xa nơi điểm danh. Hãy đến gần nơi người phụ trách đang đứng rồi quét lại, hoặc gửi yêu cầu chấm công.",
  DEVICE_USED: "Điện thoại này đã chấm công cho người khác trong lần mở mã này. Mỗi người quét bằng điện thoại của mình, hoặc gửi yêu cầu chấm công.",
  SESSION_CLOSED: "Mã điểm danh này đã đóng hoặc đã hết giờ. Nhờ người phụ trách mở mã mới rồi quét lại, hoặc gửi yêu cầu chấm công.",
  CODE_EXPIRED: "Mã QR đã hết hạn (mã tự đổi sau vài chục giây). Hãy quét lại mã đang hiện trên màn hình của người phụ trách.",
  NO_OPEN_SESSION: "Kế hoạch chưa có phiên điểm danh đang mở. Bấm Mở mã để mở phiên.",
  SESSION_ALREADY_OPEN: "Phiên điểm danh này đang mở rồi. Mở lại màn mã QR để tiếp tục.",
  SESSION_TOO_LONG: "Phiên điểm danh đã dài tới 4 giờ nên không gia hạn thêm được. Đóng phiên rồi mở phiên mới nếu còn cần.",
  // Kế hoạch có ca làm: mã vào ca chỉ quét được trong khung giờ vào ca của ca đó (máy chủ thường gửi sẵn câu có tên ca và giờ).
  OUTSIDE_CHECK_IN_WINDOW: "Chưa đến hoặc đã qua giờ vào ca của kế hoạch này nên chưa chấm công vào được. Hãy quét lại trong giờ vào ca, hoặc nhờ người phụ trách điểm danh hộ.",
};

/** Có dấu tiếng Việt: máy chủ viết sẵn câu cho người dùng thì hiện nguyên văn, bản cũ còn gửi tiếng Anh thì dùng câu của app. */
const VIETNAMESE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

/**
 * Phiếu cân của lô (chốt 03/12/2026, OMTS-223): máy chủ thường viết sẵn câu tiếng Việt có mã phiếu và hiện nguyên văn; đây là câu của app khi máy chủ không gửi câu tiếng Việt.
 */
const WEIGHING_REASON: Record<string, string | ((d: ProblemDetails) => string)> = {
  SEVERAL_WEIGHING_SHEETS: "Lô có nhiều phiếu cân, hãy chọn phiếu.",
  SHEET_INVOICED: "Phiếu cân đã có hóa đơn nên không thay đổi được.",
  LOT_CAGES_FULL: "Lô đã cân đủ số lồng đã thu.",
  CAGE_MOVE_REFUSED: "Phiếu đã hoàn tất nên chỉ Chủ HTX chuyển được lồng.",
  OWNER_ONLY: "Chỉ Chủ HTX làm được việc này.",
  SHEET_HAS_WEIGHING: "Phiếu đã có lồng hoặc số cân nên không xóa được.",
  LAST_SHEET: "Lô phải còn ít nhất một phiếu cân.",
  LOT_HAS_SEVERAL_LINES: "Lô nhiều sản phẩm chỉ có một phiếu cân.",
  // Đơn từ yêu cầu mua chưa nhận đơn thì phiếu cân của đơn chưa cân được (chốt 02/12/2026).
  REQUEST_NOT_ACCEPTED: (d) => `Yêu cầu mua ${String(d.requestCode ?? "")} chưa được nhận đơn. Chủ HTX nhận đơn trước rồi mới cân.`,
  PLAN_ORDER_INVOICED: "Đơn đã có hóa đơn trong kế hoạch nên không gỡ được.",
  WEIGHING_NOT_AGREED: (d) => `Thương lái chưa đồng ý số cân${d.sheetCode ? ` của phiếu ${String(d.sheetCode)}` : d.lotCode ? ` của lô ${String(d.lotCode)}` : ""}.`,
  // Khớp từng lồng rồi chốt phiếu (chốt 03/12/2026).
  TRADER_NOT_FINISHED: "Bạn chưa nhập đủ các lồng HTX đã cân.",
  CAGES_NOT_MATCHING: (d) => `Còn lồng chưa khớp giữa hai bên${Array.isArray(d.cageNumbers) && d.cageNumbers.length > 0 ? `: ${d.cageNumbers.map(String).join(", ")}` : ""}.`,
  WEIGHING_NOT_COMPLETED: "Hãy hoàn tất phiếu cân trước khi chốt.",
  WEIGHING_LOCKED: "Phiếu cân đã chốt, cần mở lại mới sửa được.",
  WEIGHING_NOT_CLOSED: "Phiếu cân chưa chốt.",
  NO_TRADER: "Phiếu không có thương lái nên không cần chốt.",
  LOT_FOR_ANOTHER_ORDER: "Kg đang giữ cho đơn khác.",
};

/** Lý do mà máy chủ viết sẵn câu tiếng Việt kèm mã kế hoạch, tên ca, giờ hoặc mã phiếu cân: hiện nguyên văn khi có. */
const SERVER_SENTENCE_REASONS = new Set(["CANNOT_ACCEPT", "STILL_CHECKED_IN", "TOO_FAR", "OUTSIDE_CHECK_IN_WINDOW", ...Object.keys(WEIGHING_REASON)]);

/** Câu của app cho một lý do của phiếu cân; undefined khi lý do không thuộc phiếu cân. */
function weighingReason(d: ProblemDetails): string | undefined {
  const reason = WEIGHING_REASON[String(d.reasonCode ?? "")];
  return typeof reason === "function" ? reason(d) : reason;
}

/** Lỗi MSG01 của điểm danh có câu riêng, theo tên trường của máy chủ. */
const ATTENDANCE_FIELD_TEXT: Record<string, string> = {
  "Plan member": "Bạn chưa được xác nhận trong kế hoạch này nên chưa chấm công được. Hãy báo người phụ trách kế hoạch.",
  "Device ID": "Chưa nhận ra điện thoại của bạn. Hãy đóng rồi mở lại app, sau đó quét lại.",
  "Location token": "Zalo chưa xác nhận vị trí của bạn. Hãy bật định vị, cho phép app dùng vị trí rồi thử lại.",
  "Scan attempt": "Chỉ gửi yêu cầu từ lần quét bị từ chối của chính bạn, cùng ngày, cùng vào hay ra ca, và giờ cần ghi trong vòng 30 phút quanh lần quét.",
};

/**
 * Chữ tiếng Việt cho từng mã lỗi backend (`UserMessages.cs`). Mã có tham số mà server chỉ đưa vào `detail`
 * (tên người sửa, danh sách bản ghi…) thì hiện câu chung không kèm tham số.
 */
const SERVER_TEXT: Record<string, string | ((details: ProblemDetails) => string)> = {
  MSG01: (d) =>
    ATTENDANCE_FIELD_TEXT[String(d.field ?? "")] ??
    (d.field === "Cash account" && /payOS/i.test(String(d.hint ?? ""))
      ? "HTX chưa cài tài khoản nhận tiền cho thanh toán trong app. Vui lòng báo HTX hoặc trả theo cách khác."
      : d.field === "LanePercent" && typeof d.laneNumber === "number" && typeof d.remainingPercent === "number"
        ? `Luống ${d.laneNumber} chỉ còn ${String(d.remainingPercent).replace(".", ",")}% có thể thu. Sửa phần trăm của luống này rồi lưu lại.`
        : MESSAGES.MSG01(fieldName(d))),
  MSG02: (d) => weighingReason(d) ?? MESSAGES.MSG02,
  MSG03: "Bản ghi này đã tồn tại. Hệ thống mở bản ghi có sẵn để bạn kiểm tra, không tạo bản sao.",
  MSG04: (d) => {
    const detail = String(d.detail ?? "");
    return MESSAGES.MSG04(/Zalo/i.test(detail) ? "Zalo" : /payOS/i.test(detail) ? "thanh toán payOS" : "bên ngoài");
  },
  MSG05: "Không thực hiện được thao tác với tệp. Dữ liệu gốc không thay đổi; vui lòng thử lại.",
  MSG06: "Dữ liệu vừa được người khác cập nhật. Thay đổi của bạn chưa được lưu; vui lòng xem bản mới rồi lưu lại hoặc hủy.",
  MSG08: "Không có dữ liệu trong phạm vi đã chọn.",
  MSG11: "Không thể tiếp tục vì vẫn còn bản ghi liên quan đang sử dụng. Vui lòng xử lý các bản ghi đó trước.",
  MSG12: "Thông tin đăng nhập không đúng. Vui lòng kiểm tra và thử lại.",
  MSG13: MESSAGES.MSG13,
  MSG19: MESSAGES.MSG19,
  MSG20: MESSAGES.MSG20,
  MSG21: "Kênh thông báo này chưa được cấu hình hoặc chưa đủ điều kiện nên chưa bật được.",
  MSG22: MESSAGES.MSG22,
  MSG23: MESSAGES.MSG23,
  MSG24: "Tài khoản này đã gắn với một hồ sơ nhân viên khác.",
  MSG28: "Giá trị nhỏ nhất phải nhỏ hơn giá trị lớn nhất.",
  MSG41: "Số tiền phải là bội số của 1.000 đồng.",
  MSG45: (d) => {
    const field = SERVER_FIELD[String(d.field ?? "")];
    return field ? `${field} vượt quá giới hạn cho phép.` : "Giá trị vượt quá giới hạn cho phép.";
  },
  MSG58: "Có người khác đang sửa bản ghi này. Bạn vẫn có thể sửa; khi lưu, nếu bản ghi đã đổi app sẽ báo để bạn xem bản mới.",
  LICENSE_REPLACED: "Giấy tờ này đã được thay bằng giấy tờ mới nên không sửa được nữa.",
  MSG57: MESSAGES.MSG57,
  MSG59: "Số lượng phải lớn hơn 0 và đơn giá không được âm.",
  // Mã cũ của MSG-GEN-09. Khiếu nại và vật tư sửa bè nói rõ lý do; các trường hợp khác giữ câu chung.
  MSG61: (d) => {
    const detail = String(d.detail ?? "");
    const reasonCode = String(d.reasonCode ?? "");
    const sentence = SERVER_SENTENCE_REASONS.has(reasonCode) || (reasonCode === "BUSY_ELSEWHERE" && d.otherPlanCode);
    if (sentence && VIETNAMESE.test(detail)) return detail;
    if (reasonCode === "CLAIM_WINDOW_OVER") {
      const until = typeof d.claimDeadline === "string" ? ` (hạn đến hết ngày ${date(d.claimDeadline)})` : "";
      return `Hóa đơn này đã quá hạn gửi khiếu nại${until}.`;
    }
    const planReason = PLAN_REASON[reasonCode];
    if (planReason) return planReason;
    const weighing = weighingReason(d);
    if (weighing) return weighing;
    const jobName = (d.parameters as { job_name?: unknown } | undefined)?.job_name;
    if (typeof jobName === "string") return `Chưa có loại việc “${jobName}” đang dùng. Chủ HTX cần thêm loại việc này rồi mới xác nhận người được.`;
    if (d.cycleId) return "Ngày này thuộc chu kỳ nuôi đã đóng nên không ghi hay sửa được. Hãy chọn ngày khác.";
    if (/under a quality claim/i.test(detail)) return "Hóa đơn này đang có khiếu nại chờ HTX trả lời.";
    if (/^Sales invoice .* is returned/i.test(detail)) return "Hóa đơn này đã trả hàng nên không gửi khiếu nại được.";
    if (/^Quality claim is/i.test(detail)) return "Khiếu nại này đã được trả lời. Phản hồi không sửa được.";
    if (/^Sales invoice .* is Paid/i.test(detail)) return "Hóa đơn này đã trả đủ, không cần thanh toán thêm.";
    return "Không đổi được trạng thái: trạng thái hiện tại của bản ghi không cho phép thao tác này.";
  },
  MSG68: "Mật khẩu tạm đã hết hạn. Vui lòng nhờ Chủ HTX cấp lại.",
  "MSG-CYCLE-03": "Chưa có lô giống để chọn: cần hoàn tất phiếu nhập hàng của giống trước.",
  // Kế hoạch thu hoạch (UserMessages MSG-PLAN-xx của backend).
  "MSG-PLAN-01": "Luống của lô phải là luống của bè trong kế hoạch thu hoạch.",
  "MSG-PLAN-02": "Luống này đang chờ thu trong một kế hoạch thu hoạch khác.",
  "MSG-PLAN-03": "Bè này đã có lô hoặc đã bỏ luống trong kế hoạch nên không ghi thêm hay sửa được nữa. Mở lại kế hoạch để xem.",
  "MSG-PLAN-04": "Kế hoạch thu hoạch đã bắt đầu thu nên không hủy được.",
  "MSG-PLAN-07": "Kế hoạch thu hoạch phải gắn với ít nhất một đơn hàng.",
  "MSG-PLAN-08": "Đơn này đã có kế hoạch thu hoạch. Mỗi đơn chỉ có một kế hoạch: mở kế hoạch đó để sửa, hoặc hủy nó trước.",
  "MSG-CYCLE-07": "Đây là đóng sớm nên cần Chủ HTX đồng ý. Đánh dấu ô xác nhận khi Chủ HTX đã đồng ý rồi đóng lại.",
  MSG69: MESSAGES.MSG69,
  // OMTS-132 (WorkMessages.cs, UserMessages.PayrollLocksDate): `lockedUntil`, `date` là trường mở rộng của lỗi.
  "MSG-LABOR-04": (d) => `Kỳ lương chứa ngày này đã gửi duyệt hoặc đã chốt nên không thay đổi được.${d.lockedUntil ? ` Hãy chọn ngày sau ${date(String(d.lockedUntil))}.` : ""}`,
  "MSG-LABOR-06": "Có nhân viên đã được phân công bè khác trong ngày này và chưa vào ca. Hãy xác nhận chuyển sang bè mới rồi gửi lại.",
  "MSG-LABOR-07": "Nhân viên đã vào ca hôm nay nên không đổi hay gỡ phân công được. Muốn chuyển sang bè khác, dùng “Đổi việc cho đội”.",
  "MSG-LABOR-13": (d) => d.reasonCode === "CODE_EXPIRED"
    ? PLAN_REASON.CODE_EXPIRED
    : "Không nhận ra mã QR này hoặc mã đã hết hạn. Nhờ người phụ trách mở mã điểm danh mới rồi quét lại, hoặc nhờ điểm danh hộ.",
  "MSG-LABOR-14": (d) => `Nhân viên này đã có giờ ${/check-out/i.test(String(d.detail ?? "")) ? "ra" : "vào"} hôm nay. Giờ đã ghi được giữ nguyên.`,
  "MSG-LABOR-16": "Không duyệt được yêu cầu này: kỳ lương của ngày đó đã gửi duyệt hoặc đã chốt, hoặc giờ vào và giờ ra sẽ không đúng thứ tự. Bạn có thể từ chối kèm lời nhắn.",
  "MSG-LABOR-25": (d) => `Lương ngày ${date(String(d.date ?? ""))} đã chốt. Bạn không gửi yêu cầu cho ngày này được.`,
  "MSG-LABOR-26": (d) => `Chủ HTX đã ${/rejected/i.test(String(d.detail ?? "")) ? "từ chối" : "duyệt"} yêu cầu này nên không hủy được nữa.`,
  // Khiếu nại (CLAIM-02).
  "MSG-CLAIM-03": (d) =>
    /sales return/i.test(`${String(d.cause ?? "")} ${String(d.detail ?? "")}`)
      ? "Hóa đơn này đã có phiếu trả hàng nên không chấp nhận được khiếu nại. Bạn vẫn từ chối được, kèm lý do."
      : "Hóa đơn này đã hủy nên không chấp nhận được khiếu nại. Bạn vẫn từ chối được, kèm lý do.",
  // Khách hàng (SALE-04): gộp hồ sơ.
  "MSG-SALE-04": "Cần Chủ HTX đồng ý trước khi gộp hai hồ sơ. Đánh dấu ô xác nhận khi Chủ HTX đã đồng ý rồi gộp lại.",
  // Đơn đặt hàng: giá khác bảng giá hoặc giảm giá cần Chủ HTX đồng ý (form tạo đơn tự hỏi bằng câu đầy đủ); MSG-ORDER-xx máy chủ viết sẵn tiếng Việt.
  "MSG-SALE-10": "Đơn giá khác bảng giá hoặc khoản giảm giá cần Chủ HTX đồng ý. Cần xác nhận lại trước khi lưu.",
  "MSG-ORDER-01": (d) => vietnameseOr(d, "Đơn đã có hóa đơn chưa hủy nên không hủy được."),
  "MSG-ORDER-02": (d) => vietnameseOr(d, "Yêu cầu mua này đã được đặt hàng."),
  "MSG-ORDER-03": (d) => vietnameseOr(d, "Số lượng đặt không được nhỏ hơn số đã giao."),
  "MSG-SALE-05": "Không gộp được: hồ sơ cần gộp có tài khoản thương lái còn hồ sơ giữ lại thì không. Hãy giữ hồ sơ có tài khoản và gộp hồ sơ kia vào.",
  // Phiếu thu, trả lại tiền, tài khoản nhận tiền. MSG-DEBT-01/04/05 là câu hỏi xác nhận, màn phiếu thu tự hỏi bằng tiếng Việt.
  "MSG-DEBT-01": "Cần xác nhận lại trước khi lưu.",
  "MSG-DEBT-02": "Dịch vụ báo nhận tiền không chấp nhận tài khoản này hoặc chưa trả lời. Tài khoản nhận tiền chưa đổi; vui lòng kiểm tra lại hoặc thử lại sau.",
  "MSG-DEBT-04": "Cần xác nhận lại trước khi lưu.",
  "MSG-DEBT-05": "Cần xác nhận lại trước khi lưu.",
  "MSG-DEBT-06": (d) =>
    typeof d.owedBackAmount === "number"
      ? `Số tiền trả lại không được lớn hơn số HTX đang nợ lại thương lái (${money(d.owedBackAmount)}).`
      : "Số tiền trả lại không được lớn hơn số HTX đang nợ lại thương lái.",
  // Trả tiền nhà cung cấp (PURCHASE-05): câu hỏi xác nhận, sheet ghi trả tiền tự hỏi lại bằng câu đầy đủ.
  "MSG-PURCHASE-05": "Số tiền trả nhiều hơn số HTX đang nợ, phần dư sẽ thành tiền trả trước. Cần xác nhận lại trước khi lưu.",
  "MSG-PURCHASE-06": "Mã giao dịch ngân hàng này đã được ghi cho một lần trả khác. Cần xác nhận lại trước khi lưu.",
  // Phiếu xuất vật tư: màn lập phiếu nói rõ vật tư nào thiếu (issueErrorText); đây là câu chung.
  "MSG-INPUT-01": "Không đủ vật tư trong kho để xuất. Hãy giảm số lượng hoặc chọn lô giống khác.",
  // Lịch sử thao tác: bản ghi gốc đã không còn.
  "MSG-ACCOUNT-22": "Bản ghi này không còn nữa. Thao tác vẫn được giữ trong lịch sử.",
  NOT_FOUND: "Bản ghi không tồn tại.",
  UNEXPECTED_ERROR: MESSAGES.UNEXPECTED,
  TOO_MANY_REQUESTS: "Bạn thao tác quá nhanh. Vui lòng đợi một phút rồi thử lại.",
  PASSWORD_CHANGE_REQUIRED: "Tài khoản cần đổi mật khẩu tạm trên bản web trước khi dùng tiếp.",
  MSG67: "Tài khoản cần số điện thoại đã xác minh. Vui lòng liên kết lại bằng số điện thoại Zalo.",
  ZALO_TOKEN_INVALID: "Không xác minh được tài khoản Zalo. Vui lòng mở app từ Zalo và thử lại.",
  ZALO_PHONE_TOKEN_INVALID: "Không đọc được số điện thoại từ Zalo. Vui lòng thử lại.",
  ZALO_PHONE_UNSUPPORTED: "Tài khoản HTX Thủy Sản Trung Nam chỉ dùng số điện thoại Việt Nam. Vui lòng dùng tài khoản Zalo có số Việt Nam.",
  ZALO_ALREADY_LINKED: "Tài khoản Zalo này đã liên kết với một tài khoản HTX Thủy Sản Trung Nam khác.",
  ZALO_ACCOUNT_EXISTS: "Số điện thoại này đã có tài khoản HTX Thủy Sản Trung Nam. Vui lòng bấm liên kết tài khoản.",
  ZALO_NOT_LINKED: "Tài khoản Zalo này chưa liên kết với tài khoản HTX Thủy Sản Trung Nam.",
  ZALO_APPROVAL_PENDING: "Yêu cầu của bạn đã được gửi. Vui lòng chờ HTX duyệt.",
  ZALO_REQUEST_REJECTED: (d) => LINK.rejected((d.reason as string | null) ?? null),
};

/** Câu máy chủ viết sẵn bằng tiếng Việt (MSG-ORDER-xx); câu tiếng Anh thì dùng câu dự phòng. */
function vietnameseOr(d: ProblemDetails, fallback: string): string {
  const detail = String(d.detail ?? "");
  return VIETNAMESE.test(detail) ? detail : fallback;
}

/** Chữ hiện cho người dùng khi một lời gọi API thất bại: luôn tiếng Việt, theo mã lỗi server trả. */
export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    const text = SERVER_TEXT[error.code];
    if (typeof text === "function") return text({ ...error.details, detail: error.message });
    if (text) return text;
    return error.status === 401 ? MESSAGES.MSG19 : error.status === 403 ? MESSAGES.MSG02 : MESSAGES.UNEXPECTED;
  }
  if (isNetworkError(error)) return MESSAGES.MSG07;
  if (error instanceof TimeoutError) return error.message;
  return MESSAGES.UNEXPECTED;
}
