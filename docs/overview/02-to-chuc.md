# 02. Tổ chức

## Tóm tắt

Khu Tổ chức quản lý hồ sơ nhân viên, tài khoản, quyền theo vùng, hồ sơ HTX và yêu cầu làm thương lái. Chủ HTX có các mục quản trị riêng, còn danh sách nhân viên và báo cáo sản lượng dùng mã quyền chức năng. Bảng ghi cả điều kiện hiện ở Mobile và các ràng buộc thao tác đáng chú ý của backend `origin/develop` (`e02c0317`).

## Bảng màn hình

| Màn | Đường dẫn | Tệp trang | Ai mở được | Làm được gì | API | Đi tới |
|---|---|---|---|---|---|---|
| Nhân viên | `/manage/employees` | `src/features/organization/pages/EmployeesPage.tsx` | Menu Chủ HTX có mục `staff` cần `LABOR_WORKERS`. API đọc cần `View`. Nút thêm cần `Create`. | Tìm hồ sơ, lọc trạng thái, xem danh sách. | `GET /api/employees` | Thêm hoặc chi tiết nhân viên |
| Thêm nhân viên | `/manage/employees/new` | `src/features/organization/pages/EmployeeFormPage.tsx` | Người có phiên mở được form. API cần `LABOR_WORKERS/Create`. | Nhập thông tin, loại lao động, vùng và thông tin ngân hàng. | `GET /api/zones/lookup`, `POST /api/employees` | Hồ sơ đã tạo |
| Chi tiết nhân viên | `/manage/employees/:id` | `src/features/organization/pages/EmployeeDetailPage.tsx` | API đọc cần `LABOR_WORKERS/View`. Nút duy trì hồ sơ theo `canMaintain` của backend. | Xem hồ sơ, cho nghỉ, nhận lại, mở tài khoản đã gắn. | `GET /api/employees/{id}`, `POST /api/employees/{id}/end-employment`, `POST /api/employees/{id}/resume` | Sửa nhân viên hoặc chi tiết tài khoản |
| Sửa nhân viên | `/manage/employees/:id/edit` | `src/features/organization/pages/EmployeeFormPage.tsx` | Nút từ chi tiết có `canMaintain`. API cần `LABOR_WORKERS/Edit`. | Sửa thông tin và vùng. Khi đổi loại có ngày áp dụng. | `GET /api/zones/lookup`, `GET /api/employees/{id}`, `PUT /api/employees/{id}` | Hồ sơ đã lưu |
| Tài khoản nhân viên | `/manage/accounts` | `src/features/organization/pages/AccountsPage.tsx` | Chủ HTX theo `accounts` và backend | Tìm theo tên, lọc trạng thái, xem danh sách. | `GET /api/accounts` | Chi tiết tài khoản |
| Chi tiết tài khoản | `/manage/accounts/:id` | `src/features/organization/pages/AccountDetailPage.tsx` | Chủ HTX theo backend. Có lối vào từ hồ sơ nhân viên. | Xem tài khoản và grant, khóa/mở khóa, cấp/thu hồi vai trò theo vùng hoặc toàn HTX. | `GET /api/accounts/{id}`, `GET /api/accounts/{id}/grants`, `POST /api/accounts/{id}/lock`, `POST /api/accounts/{id}/unlock`, `GET /api/roles`, `GET /api/zones/lookup`, `POST /api/accounts/{id}/grants`, `POST /api/accounts/{id}/grants/{grantId}/revoke` | Hồ sơ nhân viên đã gắn hoặc cùng màn |
| Vai trò | `/manage/roles` | `src/features/organization/pages/RolesPage.tsx` | Chủ HTX theo `permissions` và backend | Xem danh sách và số chức năng của vai trò. | `GET /api/roles` | Chi tiết vai trò |
| Chi tiết vai trò | `/manage/roles/:id` | `src/features/organization/pages/RoleDetailPage.tsx` | Chủ HTX theo backend | Xem mã chức năng, hành động và phạm vi của từng quyền. | `GET /api/roles/{id}`, `GET /api/permission-functions` | Quay lại danh sách |
| Hồ sơ HTX | `/manage/cooperative` | `src/features/organization/pages/CooperativePage.tsx` | Chủ HTX theo `cooperative` và backend | Xem, sửa thông tin chung, liên hệ, ngành nghề. Tải hoặc gỡ logo. | `GET /api/cooperative/profile`, `PUT /api/cooperative/profile`, `POST /api/cooperative/profile/logo`, `DELETE /api/cooperative/profile/logo` | Cùng màn |
| Duyệt thương lái | `/account/trader-requests` | `src/features/organization/pages/TraderRequestsPage.tsx` | Chủ HTX theo `traderRequests` và backend | Duyệt hoặc từ chối yêu cầu từ Zalo. | `GET /api/trader-requests`, `POST /api/trader-requests/{accountId}/approve`, `POST /api/trader-requests/{accountId}/reject` | Danh sách cập nhật |
| Báo cáo sản lượng | `/manage/reports` | `src/features/reports/pages/ReportsPage.tsx` | `reports` cần `HARVEST_LOTS`. API cần `View` và giới hạn vùng. Mục chỉ gắn vào menu Chủ HTX. | Xem sản lượng theo thời gian, vùng, nhóm bè/vùng/chu kỳ và danh sách lô trong nhóm. | `GET /api/zones/lookup`, `GET /api/harvest-yield` | Bảng chi tiết nhóm ngay trên màn |
| Lịch sử thao tác | `/manage/audit-log` | `src/features/audit/pages/AuditLogPage.tsx` | Chủ HTX theo `auditLog` và backend | Lọc, tải thêm và mở sự kiện. | `GET /api/audit-events`, `GET /api/audit-events/facets`, `GET /api/zones/lookup` | Chi tiết thao tác |
| Chi tiết thao tác | `/manage/audit-log/:id` | `src/features/audit/pages/AuditEventPage.tsx` | Chủ HTX theo backend | Xem người làm, thời điểm, lý do, dữ liệu trước/sau. Kiểm tra và mở bản ghi hiện tại nếu có đường dẫn tương ứng. | `GET /api/audit-events/{id}`, `GET /api/audit-events/{id}/record` | Bản ghi nghiệp vụ tương ứng hoặc ở lại lịch sử |

## Luồng

### 1. Tạo, chỉnh sửa và thay đổi tình trạng nhân viên

**Tác nhân:** Chủ HTX hoặc người có quyền `LABOR_WORKERS` tương ứng. **Điểm vào:** danh sách Nhân viên.

1. Nhân viên → tìm hoặc lọc → `GET /api/employees` → chọn hồ sơ hoặc bấm Thêm nếu có quyền tạo.
2. Form → lấy vùng từ `GET /api/zones/lookup`, tải hồ sơ nếu sửa → nhập tên, điện thoại, loại, vùng và thông tin khác → `POST /api/employees` hoặc `PUT /api/employees/{id}` → về hồ sơ. Nhân viên chính thức cần vùng. Đổi loại khi sửa gửi ngày áp dụng. Nếu gặp `MSG-LABOR-01` lúc tạo, form hỏi xác nhận Chủ HTX đã đồng ý rồi mới gửi lại.
3. Chi tiết → cho nghỉ, nhập ngày làm cuối → `POST /api/employees/{id}/end-employment` → hồ sơ đã nghỉ. Nhận lại → `POST /api/employees/{id}/resume` → hồ sơ làm việc lại. Nếu có tài khoản đã gắn, màn nhắc xem xét khóa hoặc kiểm tra quyền. Lỗi tải có nút thử lại. Lỗi lưu giữ kết quả cũ. Nguồn: `src/features/organization/pages/EmployeesPage.tsx`, `src/features/organization/pages/EmployeeFormPage.tsx`, `src/features/organization/pages/EmployeeDetailPage.tsx`.

```mermaid
flowchart TD
    A[Danh sách nhân viên] -->|Thêm| B[Nhập hồ sơ]
    A -->|Mở| C[Chi tiết]
    C -->|Sửa| B
    B -->|Cần xác nhận Chủ HTX| X[Hỏi xác nhận]
    X -->|Đồng ý| B
    B -->|Lưu được| C
    C -->|Cho nghỉ hoặc nhận lại| D[Hồ sơ đổi tình trạng]
    D -->|Có tài khoản đã gắn| E[Kiểm tra tài khoản]
```

### 2. Quản lý tài khoản và vai trò

**Tác nhân:** Chủ HTX. **Điểm vào:** Tài khoản nhân viên hoặc Vai trò trong Tổ chức.

1. Danh sách tài khoản → `GET /api/accounts` → chọn một dòng → tải tài khoản và grant. Có thể đến từ hồ sơ nhân viên liên kết.
2. Khóa hoặc mở khóa → nhập lý do → `POST /api/accounts/{id}/lock` hoặc `POST /api/accounts/{id}/unlock` → cập nhật trạng thái trả về.
3. Cấp vai trò → tải vai trò đang dùng và danh sách vùng → chọn vai trò, toàn HTX hoặc một vùng, điền thời hạn/lý do theo form → `POST /api/accounts/{id}/grants` → hiện grant mới. Thu hồi → nhập lý do → `POST /api/accounts/{id}/grants/{grantId}/revoke` → dòng chuyển trạng thái.
4. Từ mục Vai trò có thể đọc danh sách, mở chi tiết và xem hành động cùng phạm vi từng mã quyền. Lỗi tải có thể thử lại. Lỗi thao tác không thay dữ liệu đang hiển thị. Nguồn: `src/features/organization/pages/AccountDetailPage.tsx`, `src/features/organization/pages/RolesPage.tsx`, `src/features/organization/pages/RoleDetailPage.tsx`.

```mermaid
flowchart TD
    A[Tổ chức] --> B[Chi tiết tài khoản]
    A --> R[Vai trò và quyền]
    B -->|Khóa hoặc mở khóa| C[Nhập lý do và cập nhật trạng thái]
    B -->|Cấp| D[Chọn vai trò và phạm vi]
    B -->|Thu hồi| E[Xác nhận lý do]
    D --> F[Danh sách grant cập nhật]
    E --> F
```

### 3. Cập nhật hồ sơ HTX

**Tác nhân:** Chủ HTX. **Điểm vào:** Hồ sơ HTX trong Tổ chức.

1. Hồ sơ HTX → `GET /api/cooperative/profile` → hiện thông tin.
2. Sửa → `PUT /api/cooperative/profile` kèm `rowVersion` → về chế độ xem dữ liệu mới. Nếu hủy chỉnh sửa, màn hỏi trước khi bỏ thay đổi.
3. Chọn ảnh → `POST /api/cooperative/profile/logo` hoặc xác nhận gỡ → `DELETE /api/cooperative/profile/logo` → cập nhật logo. Lỗi tải, chọn ảnh hoặc lưu được báo trên màn. Nguồn: `src/features/organization/pages/CooperativePage.tsx`, `src/features/organization/services/organizationService.ts`.

```mermaid
flowchart TD
    A[Hồ sơ HTX] -->|Sửa thông tin| B[Lưu hồ sơ]
    A -->|Đổi hoặc gỡ logo| C[Cập nhật logo]
    B -->|Thành công| D[Xem hồ sơ mới]
    C -->|Thành công| D
    B -->|Lỗi| E[Hiện lỗi]
    C -->|Lỗi| E
```

### 4. Duyệt yêu cầu thương lái

**Tác nhân:** người xin làm thương lái, Chủ HTX. **Điểm vào:** yêu cầu từ Liên kết, màn Duyệt thương lái từ menu, Tài khoản hoặc thông báo.

1. Người xin gửi tên và lời nhắn tùy chọn → `POST /api/auth/zalo/trader-requests` → Chờ duyệt. Chủ HTX mở Duyệt thương lái → `GET /api/trader-requests` → danh sách đang chờ.
2. Duyệt → xác nhận → `POST /api/trader-requests/{accountId}/approve` → dòng rời danh sách chờ và tài khoản dùng được khi vào lại. Từ chối → nhập lý do → `POST /api/trader-requests/{accountId}/reject` → dòng rời danh sách, người xin thấy lý do khi liên kết lại.
3. Danh sách trống có trạng thái rỗng. Lỗi duyệt hiện thông báo, lỗi từ chối hiện trong bảng nhập lý do. Nguồn: `src/features/auth/pages/LinkAccountPage.tsx`, `src/features/organization/pages/TraderRequestsPage.tsx`, `src/features/notifications/utils/notificationKinds.ts`.

```mermaid
flowchart TD
    A[Thương lái gửi yêu cầu] --> B[Chờ Chủ HTX]
    B --> C{Chủ HTX xử lý}
    C -->|Duyệt| D[Tài khoản sử dụng được khi vào lại]
    C -->|Từ chối có lý do| E[Người xin thấy lý do]
    C -->|Lỗi| B
```

### 5. Xem báo cáo sản lượng

**Tác nhân:** người có quyền đọc `HARVEST_LOTS`. **Điểm vào:** Báo cáo từ Tổ chức hoặc Tổng quan Chủ HTX.

1. Chọn khoảng ngày, vùng khi có nhiều vùng khả dụng và kiểu gom theo bè, vùng hoặc chu kỳ → `GET /api/harvest-yield` → thấy tổng và các nhóm. Với khoảng tùy chọn thì chờ đủ hai đầu ngày.
2. Bấm nhóm → mở danh sách lô tại chỗ. Lô còn bán có thể thay đổi số liệu. Không có lô thì hiện trạng thái rỗng, lỗi báo cáo có nút thử lại. Nguồn: `src/features/reports/pages/ReportsPage.tsx`, `src/features/reports/services/reportService.ts`.

```mermaid
flowchart TD
    A[Chọn kỳ, vùng và cách gom] --> B{Đủ điều kiện tải?}
    B -->|Chưa đủ ngày| C[Chờ nhập khoảng ngày]
    B -->|Có| D[Tải báo cáo]
    D -->|Có dữ liệu| E[Mở chi tiết nhóm]
    D -->|Rỗng hoặc lỗi| F[Hiện phản hồi]
```

### 6. Tra lịch sử thao tác

**Tác nhân:** Chủ HTX. **Điểm vào:** Lịch sử thao tác trong Tổ chức.

1. Danh sách → tải sự kiện và các lựa chọn lọc → chọn thời gian, người thực hiện, loại bản ghi, thao tác hoặc vùng → `GET /api/audit-events` → kết quả theo bộ lọc.
2. Chọn sự kiện → `GET /api/audit-events/{id}` → dữ liệu trước/sau. Nếu Mobile có đường dẫn tương ứng, bấm Mở bản ghi → `GET /api/audit-events/{id}/record` → mở bản ghi hiện tại. Nếu bản ghi đã xóa, màn báo vẫn giữ lịch sử. Loại chưa ánh xạ thì dừng ở chi tiết sự kiện. Nguồn: `src/features/audit/pages/AuditLogPage.tsx`, `src/features/audit/pages/AuditEventPage.tsx`, `src/features/audit/utils/auditText.ts`.

```mermaid
flowchart TD
    A[Lọc lịch sử] --> B[Mở chi tiết thao tác]
    B -->|Có đường dẫn tương ứng| C[Kiểm tra bản ghi hiện tại]
    C -->|Còn bản ghi| D[Mở màn nghiệp vụ]
    C -->|Bản ghi đã xóa| E[Báo tại màn lịch sử]
    B -->|Chưa có ánh xạ| F[Xem dữ liệu trước và sau]
```

## Chỗ hở

| # | Mức | Mô tả | Bằng chứng (tệp:dòng) |
|---|---|---|---|
| 02-1 | Vừa | Nút mở tài khoản ở hồ sơ nhân viên chỉ kiểm tra có tài khoản gắn. Người có quyền xem hồ sơ nhưng không phải Chủ HTX có thể bấm rồi bị API tài khoản từ chối (suy luận). | `src/features/organization/pages/EmployeeDetailPage.tsx:123`, BE `src/OMTS.Api/Controllers/AccountsController.cs:15` |
| 02-2 | Vừa | Báo cáo chấp nhận quyền `HARVEST_LOTS/View` ở backend. Bộ mục Quản lý vùng có thể đọc lô nhưng thiếu mục `reports`, nên menu của vai trò này thiếu lối vào báo cáo (suy luận). | `src/utils/featureAccess.ts:38`, `src/constants/roles.ts:15`, `src/constants/roles.ts:21`, BE `src/OMTS.Api/Controllers/HarvestYieldController.cs:26` |
| 02-3 | Vừa | Lỗi tải vùng ở Báo cáo làm ẩn bộ chọn. Lỗi tải kết quả chính mới có nút thử lại. | `src/features/reports/pages/ReportsPage.tsx:29`, `src/features/reports/pages/ReportsPage.tsx:50`, `src/features/reports/pages/ReportsPage.tsx:68` |
| 02-4 | Vừa | Lịch sử thao tác tải dữ liệu cho bộ lọc riêng rồi chỉ truyền dữ liệu vào bảng lọc. Lỗi tải danh mục hoặc vùng có thể làm thiếu lựa chọn mà không có báo lỗi tại bộ lọc (suy luận). | `src/features/audit/pages/AuditLogPage.tsx:29`, `src/features/audit/pages/AuditLogPage.tsx:50` |
