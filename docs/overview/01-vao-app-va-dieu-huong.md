# 01. Vào app và điều hướng

## Tóm tắt

Mini App mở ở Tổng quan và cho phép truy xuất công khai bằng QR hoặc mã truy xuất. Người đã liên kết Zalo nhận phiên OMTS và menu lọc theo quyền. Chủ HTX có thêm số liệu và việc cần xử lý từ máy chủ. Cột API đối chiếu với backend `origin/develop` (`e02c0317`).

## Bảng màn hình

| Màn | Đường dẫn | Tệp trang | Ai mở được | Làm được gì | API | Đi tới |
|---|---|---|---|---|---|---|
| Tổng quan | `/` | `src/pages/HomePage.tsx` | Mọi người. Menu theo phiên và quyền. | Tra nguồn gốc, mở chức năng, xem lời mời và nhắc giờ công. Chủ HTX xem số liệu và việc chờ. | `GET /api/me/permissions`, `GET /api/me/notifications`, `GET /api/me/work-day-invitations`, `GET /api/me/workforce`, `GET /api/public/provenance/{qrToken}`. Dữ liệu Chủ HTX: `GET /api/zones`, `GET /api/supplier-debts`, `GET /api/purchase-receipts`, `GET /api/trader-requests`, `GET /api/purchase-requests`, `GET /api/dashboard`, `GET /api/water-measurements/zones`. | Liên kết, nhóm chức năng, màn nghiệp vụ, Tài khoản, Thông báo |
| Truy xuất nguồn gốc | `/trace` | `src/features/traceability/pages/TracePage.tsx` | Mọi người | Quét QR, dán link hoặc nhập token. Có query `origin` thì tra ngay. | `GET /api/public/provenance/{qrToken}` | Kết quả tại chỗ, quay lại |
| Thông báo | `/notifications` | `src/features/notifications/pages/InboxPage.tsx` | Mọi người mở được route. Chỉ người có phiên đọc hộp thư. | Xem tin, đọc từng tin hoặc đánh dấu tất cả đã đọc. | `GET /api/me/notifications`, `POST /api/me/notifications/{id}/read`, `POST /api/me/notifications/read-all` | Bản ghi theo loại tin, nội dung tại chỗ hoặc Liên kết |
| Tài khoản | `/account` | `src/features/account/pages/AccountPage.tsx` | Mọi người. Có phiên mới có hồ sơ, tùy chọn và thao tác phiên. | Xem thông tin HTX, phiên bản, hỗ trợ OA/điện thoại, bảo mật, điều khoản. Đổi cỡ chữ. Đăng xuất, gỡ liên kết hoặc xóa dữ liệu Zalo. | `GET /api/public/landing`, `GET /api/me/notifications`, `POST /api/auth/logout`, `DELETE /api/me/zalo-link` | Liên kết, hồ sơ, tùy chọn, điều khoản, duyệt thương lái nếu là Chủ HTX, thử thanh toán nếu là bản dev |
| Nhóm chức năng | `/menu/:group` | `src/pages/MenuGroupPage.tsx` | Cần quyền đã tải và chỉ số nhóm có mục khả dụng để thấy danh sách. | Liệt kê các mục còn quyền trong nhóm. | — | Màn tương ứng trong `FEATURE_ROUTES` |
| Liên kết tài khoản | `/link` | `src/features/auth/pages/LinkAccountPage.tsx` | Người chưa có phiên. Bản dev ngoài Zalo có nhánh demo. | Liên kết số Zalo, gửi yêu cầu làm thương lái, xem trạng thái chờ hoặc từ chối. Chọn tài khoản mẫu nếu dùng demo. | `POST /api/auth/zalo/link`, `POST /api/auth/zalo/trader-requests`, `POST /api/auth/login` (demo) | Tổng quan khi có phiên, hoặc ở lại màn liên kết |
| Điều khoản sử dụng (mới, chưa commit) | `/terms` | `src/features/account/pages/TermsPage.tsx` | Mọi người | Đọc điều khoản trong app. | — | Quay lại |
| Hồ sơ cá nhân | `/account/profile` | `src/features/account/pages/ProfilePage.tsx` | Người có phiên | Xem hồ sơ và liên hệ chỉ đọc, sửa tên hiển thị. | `GET /api/me/profile`, `PUT /api/me/profile` | Hồ sơ cập nhật, quay lại Tài khoản |
| Tùy chọn thông báo | `/account/notifications` | `src/features/notifications/pages/PreferencesPage.tsx` | Người có phiên | Bật hoặc tắt nhận qua Zalo theo loại. Loại bắt buộc được khóa bật. | `GET /api/me/notification-preferences`, `PUT /api/me/notification-preferences` | Cùng màn, quay lại Tài khoản |
| Duyệt thương lái | `/account/trader-requests` | `src/features/organization/pages/TraderRequestsPage.tsx` | Chủ HTX theo menu và backend. Route cần phiên. | Xem hàng chờ, duyệt hoặc từ chối có lý do. | `GET /api/trader-requests`, `POST /api/trader-requests/{accountId}/approve`, `POST /api/trader-requests/{accountId}/reject` | Danh sách cập nhật. Xem [Tổ chức](02-to-chuc.md). |
| Thử thanh toán | `/dev/payment-sandbox` | `src/features/development/pages/PaymentSandboxPage.tsx` | Bản dev. Route ngoài nhóm yêu cầu phiên. | Tạo đơn thử, mở Checkout SDK, đọc log và trạng thái. | `POST /orders` (server thử riêng, chỉ bản dev), `POST /orders/{id}/link` (server thử riêng, chỉ bản dev), `GET /orders/{id}` (server thử riêng, chỉ bản dev) | Checkout SDK, trạng thái đơn tại chỗ |

## Luồng

### 1. Mở app, lấy phiên và dựng Tổng quan

**Tác nhân:** khách hoặc người đã liên kết. **Điểm vào:** mở Mini App, kể cả từ tin Zalo.

1. `src/app.ts` → `src/main.tsx`. `homeOnLaunch` trong `src/utils/launchPath.ts` bỏ phần đường dẫn màn, giữ gốc `/zapps/<app id>`, query và hash. Main gọi khôi phục phiên, theo dõi mạng, cấu hình app view rồi mount React. `src/layouts/MainLayout.tsx` dựng router, splash và banner mất mạng `MSG07`.
2. `SessionGuard` thử `POST /api/auth/zalo/login` khi chưa có phiên, có Zalo và chưa chủ động đăng xuất. Có phiên thì tải `GET /api/me/permissions`. HTTP client dùng `POST /api/auth/refresh` khi cần. Thiếu phiên khi mở `/account/…` hoặc `/manage/…` thì tới `/link`. Phiên hết hạn cũng về đó kèm `MSG19`. Có phiên rồi thì `/link` trở về Tổng quan.
3. `roleKeyFor` ưu tiên Chủ HTX, Thương lái, rồi grant có tên Quản lý vùng, còn lại dùng Nhân viên. `ROLES` cung cấp bộ mục. `FEATURE_ACCESS` lọc theo loại tài khoản, Chủ HTX hoặc mã chức năng. `roleMenu` bỏ mục trùng đích. Nếu vai trò có nhóm và hơn tám mục còn quyền, `HomeMenu` hiện nhóm. Bấm mục mở đường dẫn trong `FEATURE_ROUTES` qua `useOpenFeature`.
4. Khách tiếp tục tra cứu hoặc liên kết. Người có phiên vào màn nghiệp vụ sau khi có quyền. Tổng quan hiện khung tải khi chưa có dữ liệu quyền. Nguồn: `src/features/auth/components/SessionGuard/SessionGuard.tsx`, `src/pages/HomePage.tsx`, `src/utils/featureAccess.ts`, `src/constants/roles.ts`, `src/constants/features.ts`, `src/features/dashboard/utils/roleMenu.ts`.

```mermaid
flowchart TD
    A[Mở Mini App] --> H[Đưa địa chỉ về Tổng quan và giữ query]
    H --> S{Có phiên hoặc vào lại bằng Zalo?}
    S -->|Có| P[Tải quyền]
    S -->|Chưa| V[Tra cứu công khai hoặc liên kết]
    P --> M[Chọn mục hoặc nhóm chức năng]
    P -->|Phiên hết hạn| L[Liên kết và báo MSG19]
```

### 2. Liên kết tài khoản và xin làm thương lái

**Tác nhân:** người chưa liên kết, Chủ HTX. **Điểm vào:** Liên kết tài khoản ở Tổng quan hoặc Tài khoản.

1. Màn Liên kết → người dùng bấm liên kết → app lấy token Zalo và token số điện thoại → `POST /api/auth/zalo/link`. Khớp hồ sơ hoạt động thì lưu phiên và về Tổng quan.
2. `ZALO_PHONE_NOT_FOUND` mở form xin tài khoản thương lái. Có thể chọn xin tài khoản ngay ở màn liên kết. Nhập tên và lời nhắn tùy chọn → `POST /api/auth/zalo/trader-requests` → chờ duyệt. Chủ HTX duyệt ở màn Duyệt thương lái. Khi duyệt xong, người dùng có thể vào lại bằng Zalo. Khi backend trả trạng thái từ chối, màn hiện lý do. Từ chối cấp số điện thoại thì app chỉ dẫn mở cài đặt quyền.
3. Bản dev ngoài Zalo dùng `DemoLogin` với năm tài khoản mẫu. Chọn tài khoản → `POST /api/auth/login` → có phiên và về Tổng quan. Lỗi đăng nhập hoặc liên kết giữ người dùng tại màn. Nguồn: `src/features/auth/pages/LinkAccountPage.tsx`, `src/features/auth/services/linkService.ts`, `src/features/auth/services/demoLoginService.ts`, `src/features/auth/data/demoAccounts.ts`.

```mermaid
flowchart TD
    A[Mở Liên kết] --> Z{Bản dev ngoài Zalo?}
    Z -->|Có| D[Chọn tài khoản demo]
    Z -->|Không| L[Liên kết bằng số Zalo]
    D --> H[Tổng quan có phiên]
    L -->|Khớp hồ sơ| H
    L -->|Chưa có hồ sơ hoặc chọn xin tài khoản| T[Gửi yêu cầu thương lái]
    L -->|Từ chối quyền| C[Hướng dẫn mở cài đặt quyền]
    T --> P[Chờ Chủ HTX duyệt]
    P -->|Duyệt| R[Vào lại bằng Zalo]
    P -->|Từ chối| X[Hiện lý do khi liên kết lại]
    R --> H
```

### 3. Thanh dưới, Quét mã và truy xuất

**Tác nhân:** khách tra nguồn gốc hoặc nhân viên điểm danh. **Điểm vào:** Tổng quan, Tài khoản, QR/deeplink hoặc Truy xuất.

1. `BottomNav` chỉ hiện ở Tổng quan và Tài khoản. Quét mã ở giữa gọi `useScan` và chuyển nội dung QR qua `scanTargets`.
2. Quét token truy xuất hoặc link chứa `/origin/` hay `?origin=` → `/trace?origin=…` → `GET /api/public/provenance/{qrToken}` → kết quả hoặc lỗi. Khách cũng có thể dán token/link vào ô tra cứu trên Tổng quan. Khi mở app trực tiếp từ deeplink, xem chỗ hở 01-5.
3. Mã phiên `OMTS-PLAN` → `/account/attendance-scan?code=…&scan=…` → kiểm tra phiên và gửi lần quét theo [Nhân công](03-nhan-cong.md). Mã lạ hiện báo lỗi. Nếu môi trường thiếu hỗ trợ quét, app mở Truy xuất để dán mã. Nguồn: `src/components/BottomNav/BottomNav.tsx`, `src/hooks/useScan.ts`, `src/utils/scanTargets.ts`, `src/features/traceability/components/TraceLookup/TraceLookup.tsx`.

```mermaid
flowchart TD
    Q[Quét mã] --> T{Loại nội dung}
    T -->|Token truy xuất| P[Truy xuất công khai]
    T -->|Mã OMTS-PLAN| A[Điểm danh cần phiên]
    T -->|Mã lạ| E[Báo mã không phù hợp]
    Q -->|Thiếu hỗ trợ quét| D[Dán mã ở màn Truy xuất]
    D --> P
    P --> R[Kết quả hoặc lỗi tra cứu]
```

### 4. Chuông, hộp thư và tùy chọn

**Tác nhân:** người có phiên. **Điểm vào:** chuông trên Tổng quan hoặc Tài khoản, hoặc tùy chọn ở Tài khoản.

1. `NotificationBell` lấy số chưa đọc bằng `GET /api/me/notifications` khi có phiên và khi app quay lại. Bấm chuông → Hộp thư tải danh sách bằng cùng API.
2. Bấm một tin → cập nhật đã đọc tại chỗ và gửi `POST /api/me/notifications/{id}/read` → mở đích theo `notificationTarget` nếu có, còn lại mở nội dung tại chỗ. Hộp thư lọc một số loại dành cho Chủ HTX. Đọc tất cả → xác nhận → `POST /api/me/notifications/read-all` → tải lại. Lỗi tải và lỗi đọc tất cả có phản hồi trên màn.
3. Tùy chọn → `GET /api/me/notification-preferences` → thay đổi loại có thể chỉnh → `PUT /api/me/notification-preferences` → cập nhật từ kết quả lưu. Loại bắt buộc giữ bật. Nguồn: `src/features/notifications/components/NotificationBell/NotificationBell.tsx`, `src/features/notifications/pages/InboxPage.tsx`, `src/features/notifications/pages/PreferencesPage.tsx`.

```mermaid
flowchart TD
    A[Tổng quan hoặc Tài khoản] --> B[Chuông và số chưa đọc]
    B --> C[Hộp thư]
    C -->|Tin có đích| D[Mở màn nghiệp vụ]
    C -->|Tin không có đích| E[Đọc tại chỗ]
    C -->|Đọc tất cả| F[Xác nhận và tải lại]
    A --> G[Tùy chọn nhận qua Zalo]
    G --> H[Lưu thay đổi]
```

`KINDS` trong `src/features/notifications/utils/notificationKinds.ts:233` dựng tiêu đề, câu tiếng Việt, biểu tượng, màu và đích nếu có. Các loại trong mã:

- Kế hoạch và nhân công: `WORK_DAY_PLAN_STAFFING`, `WORK_DAY_PLAN_INVITED`, `WORK_DAY_PLAN_UNSUCCESSFUL`, `WORK_DAY_PLAN_CHANGED`, `WORK_DAY_PLAN_ORDER`, `WORK_PLAN_REQUESTED`, `WORK_PLAN_RESPONDED`, `WORK_PLAN_STAFF_RESPONDED`, `WORK_ASSIGNMENT`, `PURCHASE_SHIFT_INVITED`, `PURCHASE_SHIFT_ASSIGNED`, `PURCHASE_SHIFT_RESPONDED`, `PURCHASE_SHIFT_CLOSED`, `PURCHASE_SHIFT_CONFIRMED`, `EMPLOYEE_LEAVE_REQUESTED`, `EMPLOYEE_LEAVE_REVIEWED`, `EMPLOYEE_REQUEST_NEW`, `PAYROLL_SENT_BACK`, `STAFF_ACCOUNT_LOCK_REMINDER`.
- Tài khoản và Zalo: `TRADER_ACCESS_REQUESTED`, `TRADER_ACCESS_APPROVED`, `EMPLOYEE_ACCOUNT_CREATED_VIA_ZALO`, `ZALO_ZNS_AUTH_FAILED`.
- Môi trường và vùng nuôi: `WATER_ALERT`, `WATER_ALERT_WITHDRAWN`, `WATER_MEASUREMENT_OVERDUE`, `ZONE_LICENSE_EXPIRY`, `COOPERATIVE_CERTIFICATION_EXPIRY`, `CYCLE_SEEDING_COMPLETED`, `CULTIVATION_LOG_RECORDED`, `LANE_DAMAGED`, `LANE_OUT_OF_SERVICE`, `LANE_PROGRESS_CHANGED`, `NURSERY_RECORDED`, `CYCLE_CLOSE_REMINDER`, `CYCLE_CLOSED`.
- Thu hoạch và cân: `HARVEST_PLAN_ASSIGNED`, `HARVEST_PLAN_HANDED_OVER`, `HARVEST_PLAN_LANES_SKIPPED`, `HARVEST_LOT_RECORDED`, `HARVEST_LOT_AUTO_CLOSE_WARNING`, `HARVEST_WEIGHING_SENT`, `HARVEST_WEIGHING_DISPUTED`, `HARVEST_WEIGHING_AGREED`, `HARVEST_WEIGHING_CLOSED`, `HARVEST_WEIGHING_REOPENED`.
- Mua hàng, bán hàng và truy xuất: `PURCHASE_RECEIPT_COMPLETED`, `PURCHASE_RECEIPT_CANCELLED_ADVANCE`, `SUPPLIER_TRANSACTION`, `SUPPLIER_SMS_BUDGET`, `NEW_ORDER`, `PURCHASE_REQUEST_NEW`, `PURCHASE_REQUEST_CANCELLED`, `PURCHASE_REQUEST_RESPONSE`, `PURCHASE_REQUEST_PROPOSAL`, `PURCHASE_REQUEST_PROPOSAL_ANSWERED`, `PURCHASE_REQUEST_COUNTERED`, `PURCHASE_REQUEST_RESPONDED`, `SALE_COMPLETED`, `CUSTOMER_PAYMENT_TRANSACTION`, `PENDING_SALE_STOPPED`, `CUSTOMER_MONEY_OWED_BACK`, `SALES_RETURN_RECORDED`, `QUALITY_CLAIM_NEW`, `QUALITY_CLAIM_RESPONSE`, `QUALITY_CLAIM_TRADER_ANSWER`, `QUALITY_CLAIM_COOPERATIVE_ANSWER`, `PROVENANCE_WITHDRAWN`, `TRACE_QR_SENT`. Loại ngoài bảng hiện “Thông báo mới”.

### 5. Hồ sơ, cỡ chữ và kết thúc phiên

**Tác nhân:** khách hoặc người có phiên. **Điểm vào:** Tài khoản.

1. Thông tin HTX → `GET /api/public/landing` → xem thông tin hoặc giá trị dự phòng. Bảo mật mở tại chỗ. Điều khoản mở ở `/terms`. Chọn cỡ chữ → `textSizeService` đổi cỡ gốc và lưu qua `nativeStorage`.
2. Hồ sơ → `GET /api/me/profile` → sửa tên hiển thị → `PUT /api/me/profile` với `rowVersion` → hiện dữ liệu đã lưu hoặc lỗi.
3. Đăng xuất → xác nhận → `POST /api/auth/logout`. Khi offline, app xóa phiên trên máy và lưu yêu cầu thu hồi để gửi sau. Gỡ liên kết và Xóa dữ liệu của tôi cùng gọi `DELETE /api/me/zalo-link` rồi xóa phiên trên máy và về Tổng quan khi thành công. Hộp thoại nói rõ hồ sơ nghiệp vụ vẫn được giữ và hướng dẫn liên hệ HTX nếu cần xóa hẳn. Nguồn: `src/features/account/pages/AccountPage.tsx`, `src/features/account/services/profileService.ts`, `src/features/auth/services/authService.ts`, `src/services/textSizeService.ts`.

```mermaid
flowchart TD
    A[Tài khoản] -->|Cỡ chữ, điều khoản, hỗ trợ| B[Xem hoặc áp dụng tại chỗ]
    A -->|Hồ sơ| C[Cập nhật tên hiển thị]
    A -->|Đăng xuất| D{Có mạng?}
    D -->|Có| E[Thu hồi phiên]
    D -->|Mất mạng| F[Lưu yêu cầu thu hồi]
    A -->|Gỡ liên kết hoặc xóa dữ liệu Zalo| G[Gửi yêu cầu gỡ liên kết]
    E --> H[Về trạng thái chưa có phiên]
    F --> H
    G -->|Thành công| H
    G -->|Lỗi| I[Báo lỗi tại màn]
```

### 6. Thử thanh toán ở bản dev

**Tác nhân:** người kiểm thử. **Điểm vào:** nút thử thanh toán ở Tài khoản bản dev.

1. Nhập số tiền → `POST /orders` trên server thử riêng → nhận đơn và cấu hình Checkout nếu server có trả.
2. Có cấu hình → mở Checkout SDK. Kết quả tạo đơn hoặc sự kiện phương thức riêng có thể gọi `POST /orders/{id}/link`. Màn hỏi `GET /orders/{id}` theo chu kỳ khi chờ và khi quay lại app.
3. Màn hiện dữ liệu chuyển khoản, trạng thái hoặc log theo kết quả. Thiếu URL server thử, thiếu cấu hình Checkout, lỗi mạng hoặc SDK đều có phản hồi tại màn. Nguồn: `src/features/development/pages/PaymentSandboxPage.tsx`, `src/features/development/services/paymentSandboxService.ts`.

```mermaid
flowchart TD
    A[Nhập tiền và tạo đơn thử] --> B{Có cấu hình Checkout?}
    B -->|Có| C[Mở Checkout và liên kết mã đơn]
    B -->|Thiếu| D[Hiện thông tin đơn và log]
    C --> E[Hỏi server thử và hiện trạng thái]
    C -->|Lỗi SDK| F[Hiện lỗi]
```

**Ghi chú.** Route `/dev/payment-sandbox` chỉ được đăng ký khi `import.meta.env.DEV`. Cả ba API trên màn dùng server thử riêng qua `VITE_PAYMENT_SANDBOX_URL`. Căn cứ `src/routes/developmentRoutes.tsx:5`, `src/constants/env.ts:14` và `src/features/development/services/paymentSandboxService.ts:10`.

## Chỗ hở

| # | Mức | Mô tả | Bằng chứng (tệp:dòng) |
|---|---|---|---|
| 01-1 | Vừa | Bấm một tin làm giảm số chưa đọc trước khi server xác nhận. Lỗi ghi đã đọc bị bỏ qua, nên số và trạng thái có thể đổi lại lần tải sau (suy luận). | `src/features/notifications/pages/InboxPage.tsx:53`, `src/features/notifications/pages/InboxPage.tsx:56` |
| 01-2 | Vừa | Khi nguồn dữ liệu Tổng quan của Chủ HTX lỗi, hàm tổng hợp bỏ phần lỗi và vẫn trả kết quả. Màn có thể thiếu mục mà không báo nguồn tải lỗi (suy luận). | `src/features/dashboard/services/ownerSummaryService.ts:15`, `src/features/dashboard/services/ownerSummaryService.ts:145`, `src/features/dashboard/components/OwnerDashboard/OwnerDashboard.tsx:39` |
| 01-3 | Vừa | `ROLES.admin` có bộ mục riêng nhưng `roleKeyFor` không trả về `admin`. Mục `settings` chỉ được gắn vào bộ đó. | `src/constants/roles.ts:34`, `src/utils/featureAccess.ts:81` |
| 01-4 | Thấp | Điều khoản xuất hiện ở Tài khoản. Tệp trang vẫn ghi là bản nháp cần HTX duyệt. | `src/features/account/pages/AccountPage.tsx:150`, `src/features/account/pages/TermsPage.tsx:260` |
| 01-5 | Cao | Mở app từ deeplink có `?origin=…` trở về Tổng quan và giữ query. Tổng quan không đưa token đó vào ô tra cứu, nên luồng mở từ link không tự hiện bản truy xuất (đã kiểm). | `src/main.tsx:27`, `src/utils/launchPath.ts:16`, `src/pages/HomePage.tsx:64`, `src/features/traceability/pages/TracePage.tsx:12` |
| 01-6 | Vừa | Lỗi tải quyền bị bỏ qua trong `SessionGuard`, trong khi Tổng quan chỉ hiện khung tải nếu thiếu quyền. Người dùng có thể chờ mãi mà không có nút thử lại tại màn (suy luận). | `src/features/auth/components/SessionGuard/SessionGuard.tsx:61`, `src/pages/HomePage.tsx:95` |
