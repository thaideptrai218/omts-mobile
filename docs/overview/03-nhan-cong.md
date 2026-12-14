# 03. Nhân công

## Tóm tắt

Nhân công gồm lập kế hoạch ngày làm, mời người, điểm danh theo phiên QR, phân công hằng ngày và công việc cá nhân. Nhân viên gửi hoặc hủy yêu cầu nghỉ phép hay bù giờ, còn màn quản lý cho phép xem và xử lý theo quyền Mobile. Cột API đối chiếu với backend `origin/develop` (`e02c0317`). Các thao tác quản lý chịu giới hạn quyền và phạm vi của từng vùng hoặc kế hoạch.

## Bảng màn hình

| Màn | Đường dẫn | Tệp trang | Ai mở được | Làm được gì | API | Đi tới |
|---|---|---|---|---|---|---|
| Kế hoạch ngày làm | `/manage/work-plans` | `src/features/workforce/pages/WorkDayPlansPage.tsx` | Menu cần `WORK_ASSIGNMENTS`. `WorkforceGate` nhận Chủ HTX, người có `WORK_ASSIGNMENTS` hoặc `ATTENDANCE`. Tạo cần `WORK_ASSIGNMENTS/Create`, nút chi tiết theo `allowed` từ backend. | Xem theo ngày, tuần và người. Lập/sửa kế hoạch, mời người, chốt/bỏ chốt, điểm danh, quản lý người thuê ngoài và chuyển sang ghi việc. | `GET /api/work-day-plans`, `GET /api/work-day-plans/{id}`, `POST /api/work-day-plans`, `PUT /api/work-day-plans/{id}`, `GET /api/zones/lookup`, `GET /api/zones/{zoneId}/rafts`, `GET /api/work-shifts`, `GET /api/purchase-requests`, `GET /api/nursery-batches`, `GET /api/workforce/lookups`. Tùy thao tác còn dùng các API ghi rõ ngay dưới bảng. | Chi tiết/phiên điểm danh trong cùng route. Màn nuôi trồng hoặc thu hoạch theo loại kế hoạch. |
| Kết quả quét điểm danh | `/account/attendance-scan` | `src/features/workforce/pages/AttendanceScanPage.tsx` | Route cần phiên. API quét cần hồ sơ nhân viên gắn với tài khoản. | Gửi lần quét vào/ra, xem giờ hoặc lý do từ chối, mở cài đặt quyền nếu cần, gửi yêu cầu bù giờ nếu backend cho phép. | `POST /api/work-day-plans/attendance-scans`, `POST /api/work-day-plans/attendance-requests` | Quét lại hoặc Tổng quan |
| Lời mời làm việc | `/account/work-invitations` | `src/features/workforce/pages/WorkInvitationsPage.tsx` | Có phiên và hồ sơ nhân viên gắn với tài khoản theo API | Xem lời mời từ hôm nay, thời hạn, nhận hoặc từ chối kèm lý do. | `GET /api/me/work-day-invitations`, `POST /api/me/work-day-invitations/{planId}/response` | Kết quả tại chỗ hoặc liên kết lại |
| Công việc của tôi | `/account/work` | `src/features/workforce/pages/MyWorkPage.tsx` | `myWork` và `WorkforceGate` cho Staff hoặc Chủ HTX. Hồ sơ nhân viên quyết định dữ liệu cá nhân. | Xem phân công, công và chấm công theo tháng. Phản hồi lời mời ca mua hàng. Gửi/hủy yêu cầu nghỉ phép hoặc quên giờ vào/ra. | `GET /api/me/workforce`, `POST /api/me/leave-requests`, `DELETE /api/me/leave-requests/{id}`, `GET /api/me/purchase-shifts`, `POST /api/me/purchase-shifts/{id}/response` | Các thẻ trong cùng màn |
| Phân công, chấm công | `/manage/workforce` | `src/features/workforce/pages/WorkforcePage.tsx` | Chủ HTX hoặc có `WORK_ASSIGNMENTS` hay `ATTENDANCE`. Nút theo hành động và vùng. | Xem theo ngày, phân công, đổi/gỡ, đổi việc cho đội, điểm danh hộ, ghi giờ vào đội. Có mục chấm công nhân viên chính thức. | `GET /api/workforce/lookups`, `GET /api/workforce/assignments`, `GET /api/workforce/staff-attendance`, `GET /api/zones/lookup`, `GET /api/zones/{zoneId}/rafts`, `GET /api/work-day-plans`, `GET /api/work-day-plans/{id}`, `POST /api/workforce/assignments`, `PUT /api/workforce/assignments/{id}`, `DELETE /api/workforce/assignments/{id}`, `POST /api/workforce/crew-job`, `POST /api/workforce/crew-start`, `POST /api/workforce/assignments/{id}/check-in`, `POST /api/workforce/assignments/{id}/check-out`, `POST /api/workforce/staff/{employeeId}/check-in`, `POST /api/workforce/staff/{employeeId}/check-out` | Kế hoạch ngày làm hoặc Yêu cầu của nhân viên |
| Yêu cầu của nhân viên | `/manage/leave-requests` | `src/features/workforce/pages/LeaveRequestsPage.tsx` | Menu trực tiếp cho Chủ HTX. Qua bảng phân công, `WORK_ASSIGNMENTS/View` cũng mở được. Mobile chỉ hiện duyệt/từ chối cho Chủ HTX. | Lọc yêu cầu nghỉ phép và bù giờ. Duyệt hoặc từ chối. Nếu cần, chọn loại việc và bè để ghi giờ vào. | `GET /api/workforce/leave-requests`, `POST /api/workforce/leave-requests/{id}/review`, `GET /api/workforce/lookups`, `GET /api/zones/lookup`, `GET /api/zones/{zoneId}/rafts` | Danh sách cập nhật |
| Cài đặt chấm công | `/manage/attendance-settings` | `src/features/workforce/pages/AttendanceSettingsPage.tsx` | Chủ HTX theo `attendanceSettings` và `WorkforceGate` | Thêm loại việc và giá giờ, lưu thiết lập nghỉ/làm tròn và bảng quy đổi công theo ngày áp dụng. | `GET /api/attendance-settings`, `POST /api/attendance-settings`, `GET /api/job-types`, `POST /api/job-types` | Cùng màn |

API theo thao tác của màn Kế hoạch ngày làm:

- Chọn dữ liệu lập kế hoạch: `GET /api/work-day-plans/responsibles`, `GET /api/work-day-plans/seeding-options`, `GET /api/work-day-plans/seed-lot-options`, `GET /api/work-day-plans/other-job-options`.
- Bố trí người: `GET /api/work-day-plans/availability`, `POST /api/work-day-plans/{id}/invite`, `POST /api/work-day-plans/{id}/members/{memberId}/confirm`, `POST /api/work-day-plans/{id}/members/{memberId}/remove`, `PUT /api/work-day-plans/{id}/required-people`.
- Trạng thái kế hoạch: `POST /api/work-day-plans/{id}/lock`, `POST /api/work-day-plans/{id}/unlock`, `POST /api/work-day-plans/{id}/complete`, `POST /api/work-day-plans/{id}/cancel`.
- Điểm danh: `GET /api/work-day-plans/{id}/attendance-sessions/current`, `POST /api/work-day-plans/{id}/attendance-sessions`, `POST /api/work-day-plans/{id}/attendance-sessions/{sessionId}/extend`, `POST /api/work-day-plans/{id}/attendance-sessions/{sessionId}/close`, `POST /api/work-day-plans/{id}/members/{memberId}/check-in`, `POST /api/work-day-plans/{id}/members/{memberId}/check-out`, `POST /api/workforce/crew-start`.
- Thuê ngoài: `POST /api/work-day-plans/{id}/outsiders`, `PUT /api/work-day-plans/{id}/outsiders/{outsiderId}`, `DELETE /api/work-day-plans/{id}/outsiders/{outsiderId}`, `POST /api/work-day-plans/{id}/outsiders/{outsiderId}/pay`, `GET /api/cash-accounts` khi chọn chuyển khoản.

## Luồng

### 1. Lập kế hoạch và chốt người

**Tác nhân:** Chủ HTX hoặc người lập/phụ trách được cấp quyền. **Điểm vào:** Kế hoạch ngày làm, hoặc lối vào ngữ cảnh từ vùng nuôi và bán hàng.

1. Kế hoạch → chọn ngày hoặc tuần → `GET /api/work-day-plans` → mở chi tiết bằng `GET /api/work-day-plans/{id}`. Có quyền tạo thì mở form. Chọn Thu hoạch, Ươm giống, Thả giống hoặc Việc khác. Form tải lựa chọn theo loại, vùng, bè, ca, hồ sơ nguồn và người phụ trách.
2. Lưu bằng `POST /api/work-day-plans` hoặc `PUT /api/work-day-plans/{id}` → cập nhật chi tiết. Kế hoạch cho thấy thiếu hay đủ người. Trong chi tiết, người có quyền có thể đổi số người, mời, xác nhận hộ hoặc gỡ. Nếu chuyển người từ chỗ khác, app hỏi xác nhận theo phản hồi của backend.
3. Chốt người → `POST /api/work-day-plans/{id}/lock` → đã chốt. Nếu thiếu người, app hỏi lại và gửi `confirmShort` khi được đồng ý. Lời mời còn chờ chuyển sang không thành công. Bỏ chốt → `POST /api/work-day-plans/{id}/unlock` → về đủ hoặc chưa đủ người.
4. Người có quyền có thể thêm, sửa hoặc xóa dòng thuê ngoài. Với dòng chưa trả, nút Trả tiền theo `canPayOutsiders` mở form tiền mặt/chuyển khoản. Gửi `POST /api/work-day-plans/{id}/outsiders/{outsiderId}/pay` → lập phiếu chi và đánh dấu dòng đã trả.
5. Trong ngày làm, mở điểm danh hoặc vào màn ghi nhận theo loại việc nếu đủ điều kiện. Nút hoàn thành/hủy gửi `POST …/{id}/complete` hoặc `POST …/{id}/cancel` theo `allowed`. Lỗi quyền, trạng thái hoặc xung đột hiện ở màn. Nguồn: `src/features/workforce/pages/WorkDayPlansPage.tsx`, `src/features/workforce/components/WorkDayPlanForm/WorkDayPlanForm.tsx`, `src/features/workforce/components/WorkDayPlanDetail/WorkDayPlanDetail.tsx`, `src/features/workforce/components/PlanMembers/PlanMembers.tsx`, `src/features/workforce/components/PlanRecord/PlanRecord.tsx`, `src/features/workforce/components/PlanOutsiders/PlanOutsiders.tsx`.

```mermaid
flowchart TD
    A[Chọn ngày và lập kế hoạch] --> B[Thiếu hoặc đủ người]
    B --> C[Mời, xác nhận hộ hoặc gỡ người]
    C --> B
    B -->|Có người thuê ngoài| I[Ghi dòng thuê ngoài và trả tiền khi có quyền]
    B -->|Chốt người| D{Còn thiếu người?}
    D -->|Có, xác nhận chốt thiếu| E[Đã chốt]
    D -->|Đủ| E
    E -->|Bỏ chốt| B
    E -->|Đúng ngày| F[Mở điểm danh hoặc ghi việc]
    F --> G[Hoàn thành khi được phép]
    B -->|Hủy khi được phép| H[Đã hủy]
```

### 2. Mời và trả lời lời mời làm việc

**Tác nhân:** người quản lý kế hoạch, nhân viên được mời. **Điểm vào:** chi tiết kế hoạch và ô Lời mời hoặc chuông thông báo.

1. Người quản lý mở danh sách nhân viên, xem tình trạng rảnh, chọn người và hạn trả lời → `POST /api/work-day-plans/{id}/invite` → lời mời chờ trả lời.
2. Nhân viên mở Lời mời làm việc → `GET /api/me/work-day-invitations`. Tham số `plan` từ tin giúp cuộn tới lời mời tương ứng.
3. Chọn nhận hoặc từ chối có lý do → `POST /api/me/work-day-invitations/{planId}/response` → đã nhận, từ chối hoặc không thành công nếu đã đủ người hoặc quá hạn. Kết quả cập nhật theo máy chủ. Phiên hết hạn thì có đường dẫn liên kết lại. Nguồn: `src/features/workforce/components/PlanInviteSheet/PlanInviteSheet.tsx`, `src/features/workforce/pages/WorkInvitationsPage.tsx`, `src/features/workforce/services/workDayInvitationService.ts`.

```mermaid
flowchart TD
    A[Quản lý gửi lời mời] --> B[Nhân viên mở Lời mời]
    B --> C{Trả lời}
    C -->|Nhận và còn chỗ| D[Đã nhận]
    C -->|Từ chối| E[Ghi lý do]
    C -->|Hết hạn hoặc đã đủ| F[Không thành công]
```

### 3. Điểm danh bằng phiên QR và xử lý quét bị từ chối

**Tác nhân:** người phụ trách hoặc Chủ HTX, nhân viên, người duyệt yêu cầu. **Điểm vào:** mục Điểm danh trong kế hoạch và nút Quét mã.

1. Sau khi chốt người, tới ngày làm → mở phiên vào hoặc ra bằng `POST /api/work-day-plans/{id}/attendance-sessions`. App lấy vị trí Zalo của người mở, hiển thị mã và thời gian còn lại. Tải `GET …/attendance-sessions/current` để làm mới mã và danh sách quét. Có thao tác gia hạn, đóng phiên hoặc điểm danh hộ theo quyền.
2. Nhân viên quét → `scanTargets` chuyển đến `/account/attendance-scan` → app nhận diện lần quét, lấy token Zalo và vị trí → `POST /api/work-day-plans/attendance-scans`. Máy chủ kiểm mã, phiên, điều kiện vị trí và hồ sơ. Thành công thì hiện giờ vào/ra. Quay lại kết quả cũ không gửi lại cùng mã lần quét.
3. Bị từ chối → hiện lý do và có thể quét lại. Khi có bản nháp từ lỗi, nhân viên gửi yêu cầu kèm `scanAttemptId` bằng `POST /api/work-day-plans/attendance-requests` → chờ duyệt; hoặc người quản lý đủ quyền ghi hộ kèm lý do theo điều kiện backend. Nguồn: `src/features/workforce/components/PlanAttendance/PlanAttendance.tsx`, `src/features/workforce/components/AttendanceSessionScreen/AttendanceSessionScreen.tsx`, `src/features/workforce/pages/AttendanceScanPage.tsx`, `src/features/workforce/utils/attendanceScanFlow.ts`, `src/features/workforce/components/ScanRequestSheet/ScanRequestSheet.tsx`.

```mermaid
flowchart TD
    A[Người phụ trách mở phiên] --> B[Nhân viên quét QR]
    B --> C{Máy chủ chấp nhận?}
    C -->|Có| D[Hiện giờ vào hoặc ra]
    C -->|Từ chối| E[Hiện lý do]
    E -->|Quét lại| B
    E -->|Có đề nghị điền sẵn| F[Gửi yêu cầu bù giờ]
    E -->|Có quyền ghi hộ| G[Ghi giờ và lý do]
    F --> H[Chờ duyệt]
```

### 4. Phân công và điểm danh từ bảng ngày

**Tác nhân:** Chủ HTX hoặc người có quyền phân công/chấm công. **Điểm vào:** Phân công hoặc Chấm công ở menu.

1. Bảng ngày → tải phân công và tra cứu → hiện danh sách theo ngày. Có `ATTENDANCE/View` mới tải mục nhân viên chính thức.
2. Chọn người, vùng, bè và loại việc → `POST /api/workforce/assignments`. Người có quyền sửa/gỡ dùng `PUT` hoặc `DELETE /api/workforce/assignments/{id}`. Nếu người đã ở bè khác, màn hỏi chuyển. Thu hoạch, ươm và treo giống chuyển sang kế hoạch ngày làm.
3. Trong ngày có thể đổi việc đội, ghi giờ vào cho đội hoặc ghi hộ giờ vào/ra cho từng người. App gửi API tương ứng rồi tải lại bảng. Lỗi xung đột hoặc dữ liệu chưa đủ giữ hộp thao tác để xử lý. Nguồn: `src/features/workforce/pages/WorkforcePage.tsx`, `src/features/workforce/services/workforceService.ts`.

```mermaid
flowchart TD
    A[Bảng công việc theo ngày] --> B{Thao tác}
    B -->|Việc ngoài đồng| C[Kế hoạch ngày làm]
    B -->|Phân công hoặc chỉnh sửa| D[Lưu phân công]
    D -->|Trùng bè| E[Hỏi xác nhận chuyển]
    E --> D
    B -->|Ghi giờ hoặc đổi việc đội| F[Gửi thao tác]
    D --> G[Tải lại bảng]
    F --> G
```

### 5. Công việc cá nhân và yêu cầu nghỉ phép hoặc bù giờ

**Tác nhân:** nhân viên, Chủ HTX, người quản lý có quyền xem. **Điểm vào:** Công việc của tôi và Yêu cầu của nhân viên.

1. Nhân viên → chọn tháng → `GET /api/me/workforce` → phân công, giờ làm và yêu cầu. Thẻ công việc còn tải và phản hồi ca mua hàng bằng API `/api/me/purchase-shifts`; đây là luồng riêng với Lời mời làm việc.
2. Chọn Nghỉ phép, Quên giờ vào hoặc Quên giờ ra → nhập khoảng ngày hoặc giờ đề nghị và lý do → `POST /api/me/leave-requests` → chờ duyệt. Có thể hủy yêu cầu chờ bằng `DELETE /api/me/leave-requests/{id}`.
3. Màn quản lý → `GET /api/workforce/leave-requests` → lọc trạng thái. Chủ HTX duyệt hoặc từ chối bằng `POST /api/workforce/leave-requests/{id}/review`. Từ chối cần lý do. Khi máy chủ yêu cầu phân công để duyệt quên giờ vào, chọn loại việc và bè rồi gửi lại.
4. Nhân viên xem kết quả khi tải lại. Lỗi xung đột làm màn quản lý tải lại. Nguồn: `src/features/workforce/pages/MyWorkPage.tsx`, `src/features/workforce/pages/LeaveRequestsPage.tsx`, `src/features/workforce/components/MyPurchaseShifts/MyPurchaseShifts.tsx`.

```mermaid
flowchart TD
    A[Nhân viên gửi yêu cầu] --> B[Chờ duyệt]
    B -->|Nhân viên hủy| C[Đã hủy]
    B -->|Chủ HTX duyệt| D{Cần chọn việc và bè?}
    D -->|Có| E[Chọn việc và bè rồi gửi lại]
    E --> F[Đã duyệt]
    D -->|Không| F
    B -->|Chủ HTX từ chối có lý do| G[Đã từ chối]
```

### 6. Lưu cài đặt chấm công

**Tác nhân:** Chủ HTX. **Điểm vào:** Cài đặt chấm công.

1. Mở màn → `GET /api/attendance-settings` và `GET /api/job-types` → xem thiết lập và loại việc.
2. Thêm loại việc → `POST /api/job-types` với giá giờ. Hoặc sửa ngày hiệu lực, nghỉ, làm tròn và bảng quy đổi → `POST /api/attendance-settings`. Có nút điền bảng tròn theo ca.
3. Thành công thì thông báo và tải lại dữ liệu. Lỗi trùng loại việc hoặc ngày áp dụng không hợp lệ có phản hồi. Nguồn: `src/features/workforce/pages/AttendanceSettingsPage.tsx`, `src/features/workforce/utils/attendanceTiers.ts`.

```mermaid
flowchart TD
    A[Cài đặt chấm công] -->|Thêm loại việc| B[Lưu tên và giá giờ]
    A -->|Đổi thiết lập| C[Lưu quy tắc và ngày áp dụng]
    B -->|Đạt| D[Tải lại dữ liệu]
    C -->|Đạt| D
    B -->|Lỗi| E[Hiện lỗi]
    C -->|Lỗi| E
```

## Chỗ hở

| # | Mức | Mô tả | Bằng chứng (tệp:dòng) |
|---|---|---|---|
| 03-1 | Cao | Mobile chỉ hiện nút duyệt/từ chối cho Chủ HTX. Backend còn cho tài khoản có `ATTENDANCE/Edit` trong vùng làm việc của nhân viên, hoặc có quyền ở một vùng nếu nhân viên không có vùng cố định. Người được cấp đúng quyền có thể xem nhưng không xử lý được từ Mobile (suy luận). Giới hạn này có thể là chủ ý và cần chủ dự án xác nhận. | `src/features/workforce/pages/LeaveRequestsPage.tsx:42`, `src/features/workforce/pages/LeaveRequestsPage.tsx:88`, `src/utils/featureAccess.ts:11`, BE `src/OMTS.Api/Controllers/WorkforceController.cs:141`, BE `src/OMTS.Application/Features/Labor/Work/EmployeeRequestService.cs:379` |
| 03-2 | Cao | Gate cho quyền `ATTENDANCE` vào bảng phân công. Màn luôn tải phân công và tra cứu, trong khi hai API cần `WORK_ASSIGNMENTS/View`. Người chỉ có quyền `ATTENDANCE` bị từ chối khi màn tải dữ liệu phân công (đã kiểm). | `src/features/workforce/components/WorkforceGate/WorkforceGate.tsx:21`, `src/features/workforce/pages/WorkforcePage.tsx:73`, `src/features/workforce/pages/WorkforcePage.tsx:76`, BE `src/OMTS.Api/Controllers/WorkforceController.cs:32`, BE `src/OMTS.Api/Controllers/WorkforceController.cs:39` |
| 03-3 | Vừa | App đánh dấu lần quét đã gửi trước khi POST hoàn tất. Lỗi mạng trước khi máy chủ nhận vẫn có thể khiến lần đó hiện “đã được gửi” khi quay lại màn cũ (suy luận). | `src/features/workforce/utils/attendanceScanFlow.ts:24`, `src/features/workforce/utils/attendanceScanFlow.ts:31`, `src/features/workforce/pages/AttendanceScanPage.tsx:59` |
