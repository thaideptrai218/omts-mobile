# Sửa Mini App theo backend mới trước khi gửi Zalo duyệt (06/12/2026)

## Vấn đề

Người dùng hỏi sau khi backend `develop` (e584552f) gộp nhiều thay đổi: "mini app còn gì phải sửa không", rồi "sửa hết cho tôi".
Đọc backend mới bằng `git show origin/develop:...` (không đụng cây làm việc của backend) thì thấy bốn việc:

1. Backend #208 bỏ app nhân viên riêng. `api/me/workforce` và `api/me/leave-requests` nay nhận phiên tài khoản thường của người
   liên kết Zalo với hồ sơ nhân viên. Mobile vẫn tắt "Công việc của tôi" bằng cờ `EMPLOYEE_WORK_ENABLED` (đặt ngày 24/11/2026,
   khi các API này chỉ nhận phiên app nhân viên). Hệ quả: nhân viên không trả lời được lời mời ca mua hàng, trong khi Chủ HTX
   cần câu trả lời đó trước khi nhận đơn có phân người.
2. Backend gửi 12 loại thông báo mà `KINDS` không có, nên app chỉ hiện "Thông báo mới" và "Bạn có một thông báo mới từ HTX."
3. "Lịch nhận hàng" (`pickup`) của thương lái, "Gửi thông báo" (`broadcast`) và nhóm "Sắp có" của Chủ HTX mở trang
   "đang xây dựng". Zalo từ chối app có tính năng dở dang hay demo (CLAUDE.md mục 4). Chủ dự án chốt: "ẩn luôn, xóa luôn".
4. PR #20 (màn báo lỗi cho từng màn, chiều cao thanh trạng thái Android) chưa vào `develop` và đang xung đột. Trong khi đó
   CLAUDE.md đã mô tả `PageErrorBoundary` như thể đã có.

## Đã làm

| Việc | Thay đổi |
|---|---|
| Công việc của tôi | Bỏ cờ `EMPLOYEE_WORK_ENABLED` ở `features.ts`, `featureAccess.ts`, `HomePage.tsx`, `workforceRoutes.tsx`, `notificationKinds.ts`. `/account/work`, ô trên trang chủ và đường dẫn từ thông báo (phân công, nghỉ phép, ca mua hàng) có lại. Model `MyWork` khớp DTO mới; màn không dùng `attendance-qr`. |
| 12 loại thông báo | Thêm vào `KINDS`, câu chữ theo bản web (`omts-web` `src/features/inbox-api/notification-text.ts`). Có test ở `notificationKinds.test.ts`. |
| Gỡ chức năng dở | Xóa `pickup`, `broadcast`, nhóm "Sắp có", `MOCK_FEATURES` và cả thư mục `src/features/mock` cùng route `/mock/:key`, vì không còn gì dẫn tới đó. Khu màu `stone` giữ lại cho dòng "Xóa dữ liệu của tôi". |
| PR #20 | Gộp nhánh `fix/mobile-error-boundary`. Mọi route trong `AppRoutes` bọc `PageErrorBoundary`; main gọi `applyAppView()`. |

### Cách đọc 12 loại thông báo

| Loại | Nội dung server gửi | Mobile |
|---|---|---|
| `CUSTOMER_MONEY_OWED_BACK` | `MSG-SALE-18` (hóa đơn bị hủy, hiệu chỉnh, sửa, giảm giá) hoặc `MSG-CLAIM-05` (phiếu trả hàng) | Rẽ theo `messageCode`; `action_text` tiếng Anh dịch qua `INVOICE_ACTIONS`. Mở màn trả lại tiền. |
| `SALES_RETURN_RECORDED` | `MSG-CLAIM-05` | Mở hóa đơn của phiếu. |
| `PENDING_SALE_STOPPED` | `MSG-SALE-24` | Chỉ nhắc tiền mặt khi `cash_amount > 0`. Không có bản ghi để mở. |
| `SUPPLIER_SMS_BUDGET` | `MSG-PURCHASE-11` | Hiện số tin đã gửi trên ngân sách. |
| `LANE_DAMAGED`, `LANE_OUT_OF_SERVICE`, `LANE_PROGRESS_CHANGED` | `MINI_APP_NOTIFICATION`, câu tiếng Anh cố định trong `text` | Đọc lại câu bằng regex rồi viết tiếng Việt; câu khác mẫu thì hiện câu ngắn của loại, không bao giờ hiện tiếng Anh. Mở bè. |
| `NURSERY_RECORDED` | `MINI_APP_NOTIFICATION`, sáu mẫu câu | Như trên; số con viết kiểu Việt Nam. Ươm giống chỉ làm trên web nên không mở màn. |
| `WORK_DAY_PLAN_ORDER`, `EMPLOYEE_ACCOUNT_CREATED_VIA_ZALO`, `ZALO_ZNS_AUTH_FAILED` | Câu tiếng Việt sẵn | Hiện nguyên câu. Mở kế hoạch, hồ sơ nhân viên; lỗi ZNS sửa trên web. |
| `PURCHASE_SHIFT_ASSIGNED` | Đã đăng ký ở backend, chưa gửi | Câu ngắn, mở "Công việc của tôi". |

Ba loại cũ `WORK_PLAN_REQUESTED`, `WORK_PLAN_RESPONDED`, `PAYROLL_SENT_BACK` giữ lại, vì hộp thư có thể còn dòng cũ của chúng.

## Lỗi gặp và cách sửa

### Xung đột khi gộp PR #20

- Lệnh: `git merge --no-ff --no-commit origin/fix/mobile-error-boundary`.
- Kết quả: `CONFLICT (content)` ở `src/services/zaloService.ts` và `docs/learning/README.md`.
- Nguyên nhân: sau khi PR #20 tách nhánh, `develop` đã thêm `keepScreen`, `openPhone`, `PhotoSource` vào cùng dòng import của
  `zaloService.ts` mà PR #20 sửa để thêm `configAppView`. Trong `README.md`, cả hai bên cùng thêm dòng vào cuối bảng.
- Cách sửa: gộp hai danh sách import; bảng thì xếp dòng 18 (PR #20) trước các dòng 19 đến 27 của `develop`.
- Kiểm lại: không còn route nào trong `AppRoutes` thiếu `guard(`; `tsc`, `eslint` đều 0 lỗi.

### Lý do có ngoặc làm hỏng câu tiến độ luống

Câu server có dạng `Raft B01, lane 2: seeded 40% to 62.5% (Đếm lại (lần 2)).`. Nhóm bắt phần thay đổi viết tham lam
(`([\s\S]*)`) thì dừng ở dấu `(` cuối cùng, nên phần thay đổi nuốt luôn "Đếm lại". Phần thay đổi không bao giờ chứa ngoặc,
nên đổi thành không tham lam (`([\s\S]*?)`). Test "rewrites the server's English lane sentences" giữ trường hợp này.

### Import thừa sau khi xóa nhóm "Sắp có"

`eslint` báo `'FeatureKey' is defined but never used` ở `src/constants/roles.ts`, vì kiểu này chỉ dùng cho `devOnly` và phép
ép kiểu của nhóm "Sắp có". Đã xóa import.

## Còn chờ chủ dự án

- Thông tin thật của HTX trong `src/constants/cooperative.ts`: mã số, địa chỉ, số điện thoại, kênh hỗ trợ. Hiện vẫn là dữ liệu mẫu.
- "Xóa dữ liệu của tôi" (CLAUDE.md mục 6): hiện chỉ mở chính sách bảo mật. Cần chốt sẽ xóa gì. Dữ liệu nghiệp vụ không được
  xóa cứng.
- Nội dung "Điều khoản sử dụng" cần HTX duyệt.
- Ticket đổi tên Mini App ở Mini App Center.

## Kiểm tra

- `npx tsc --noEmit`, `npx eslint src --max-warnings=0`, `npm test` (286 test), `npm run build`. Bản build không còn chữ của màn
  dữ liệu mẫu.
- Chạy `npm start` với máy chủ giả, khung 390 px:
  - Nhân viên: trang chủ có ô "Công việc của tôi", màn mở ra có phân công trong tháng.
  - Nhân viên thứ hai: máy chủ cố tình trả `assignments: null`. Chỉ màn đó hiện "Màn này vừa gặp lỗi"; bấm "Về trang chủ" thì
    về `/`.
  - Chủ HTX: hộp thư hiện câu tiếng Việt cho các loại mới. Loại backend chưa có ở mobile vẫn hiện "Thông báo mới". Bấm thông báo
    luống thì mở `/manage/rafts/raft-1`. Trang chủ không còn "Sắp có".
  - Thương lái: không còn "Lịch nhận hàng".
- Chưa thử với backend staging và chưa thử trong Zalo.
