# 21. Điểm danh bằng mã QR của người phụ trách kế hoạch ngày làm

Quyết định của chủ dự án ngày 29/11/2026. Cần backend có nhánh `feature/plan-attendance-qr` (omts-backend).

## Vấn đề

Luồng cũ (SRS LABOR-07): nhân viên mở **mã QR cá nhân** ở "Công việc của tôi", Quản lý vùng quét mã đó để vào ca, ra ca. Trên Mini App luồng này
không chạy: các API `/api/me/*` của nhân viên chỉ nhận token của app nhân viên, còn Mini App đăng nhập bằng tài khoản Zalo, nên "Công việc của tôi" đang tắt
(`EMPLOYEE_WORK_ENABLED = false`). Người phụ trách cũng phải đi quét từng điện thoại.

## Luồng mới

1. Ở chi tiết kế hoạch (mục Hôm nay), người phụ trách hoặc Chủ HTX bấm **Tạo mã vào ca** hoặc **Tạo mã ra ca**. Chỉ trong ngày làm, khi kế hoạch đủ người
   hoặc đang làm (`allowed.canTakeAttendance`).
2. Màn hiện mã QR, mã **tự đổi sau 30 giây** (ký HMAC, mang sẵn kế hoạch và hành động), nên chụp gửi người vắng mặt không dùng được lâu. Màn tải lại kế hoạch
   mỗi 5 giây để thấy "Đã vào ca 3/5 người" và tên người chưa quét.
3. Người trong kế hoạch bấm nút **Quét mã** ở giữa thanh dưới. `scanTargets` nhận ra mã `OMTS-PLAN.…`, mở `/account/attendance-scan`, màn gửi mã một lần
   (`POST api/work-day-plans/attendance-scans`); máy chủ ghi giờ cho hồ sơ nhân viên gắn với tài khoản (`Employee.AccountId`).
4. Ai không quét được thì người phụ trách bấm **Vào ca hộ** / **Ra ca hộ** ở từng người.

Luật giờ giữ như LABOR-04: chỉ hôm nay, không ghi vào kỳ lương đã chốt, giờ vào trước giờ ra, chỉ vào ca khi kế hoạch đủ người. Chỉ người đã nhận ca hoặc được
xác nhận thay mới quét được (400 `Plan member`).

## Dữ liệu đi đâu

| Màn | Gọi | Đọc |
|---|---|---|
| Chi tiết kế hoạch, khối Điểm danh | `GET api/work-day-plans/{id}/attendance-code?action=CheckIn\|CheckOut`, `POST …/members/{memberId}/check-in\|check-out` | `allowed.canTakeAttendance`, `members[].checkInAt`, `checkOutAt`, `checkInMethod` |
| Kết quả điểm danh | `POST api/work-day-plans/attendance-scans` `{ code }` | `action`, `at`, `planCode`, `messageCode` |

Mã nguồn: `PlanAttendance` (khối điểm danh), `PlanAttendanceCode` (sheet mã QR đổi liên tục), `AttendanceScanPage`, quy tắc `PLAN_ATTENDANCE_CODE` trong
`src/utils/scanTargets.ts`. Đã gỡ mã QR cá nhân ở "Công việc của tôi" và nút "Quét mã QR của nhân viên" ở `AttendanceMarkSheet` (giờ chỉ còn điểm danh hộ).

## Câu hỏi khi bảo vệ

- **Vì sao mã đổi liên tục?** Mã cố định thì chụp gửi cho người không có mặt là điểm danh được. Mã 30 giây, ký bằng khóa của server, không đoán hay sửa được.
- **Vì sao mã vào ca và mã ra ca tách riêng?** Người phụ trách chủ động quyết lúc nào cho ra ca; quét nhầm hai lần không biến thành ra ca.
- **Máy chưa được Zalo duyệt quyền quét QR thì sao?** Quyền quét QR phải xin theo Mini App ID; chưa duyệt thì người phụ trách điểm danh hộ.

## Còn lại

- SRS cần ghi cách điểm danh mới thay LABOR-07 và cách ghi `PlanCode`.
- Backend vẫn giữ API mã QR cá nhân cũ (`GET api/me/attendance-qr`) cho app nhân viên; mobile không gọi nữa.
- Chưa thử trong Zalo: cần deploy backend và cấp quyền quét QR cho Mini App.
