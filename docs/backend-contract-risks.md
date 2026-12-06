# Backend đổi gì thì mobile sập

Kiểm ngày 07/12/2026. Bản đối chiếu:
- backend `develop` ở commit `db53771c`;
- mobile nhánh `fix/mini-app-review-readiness` (PR #47).

Backend được đọc bằng `git show origin/develop:...`; không đụng cây làm việc của backend.

Mobile không tự kiểm dữ liệu backend trả về. Model trong `src/features/<nghiệp-vụ>/models/` chỉ là kiểu TypeScript, chạy thật thì không kiểm gì. Backend đổi tên trường, bỏ trường hoặc thêm giá trị mới thì mobile chỉ biết khi màn đó chạy tới chỗ đọc.

## Hôm nay chưa có gì sập

| Đối chiếu | Kết quả |
|---|---|
| 231 đường dẫn API mobile gọi | Đều có route trên backend `develop` |
| 19 mã chức năng mobile dùng để dựng menu (`src/utils/featureAccess.ts`) | Đều có trong `PermissionFunctions` của backend |
| 17 hằng số ID trạng thái viết cứng trong mobile | Đều khớp `StatusIds.cs` của backend |
| Dữ liệu trả về đổi từ backend #208 tới nay | Chỉ ở phần tài khoản và push. Backend #215 bỏ `api/me/devices`, PR mobile #46 đang xử lý |

## Năm mức hậu quả

| Mức | Người dùng thấy gì |
|---|---|
| **1. Không ai dùng được phần quản trị** | Liên kết, vào lại hoặc làm mới phiên hỏng. Chỉ còn tra cứu truy xuất công khai. |
| **2. Cả app báo lỗi** | Màn "Ứng dụng vừa gặp lỗi" (`AppCrash`), chỉ còn nút "Tải lại app". |
| **3. Một màn báo lỗi** | Màn đó hiện "Màn này vừa gặp lỗi" (`PageErrorBoundary`), có "Thử lại", "Về trang chủ". Màn khác vẫn dùng được. |
| **4. Màn chạy nhưng sai** | Chữ trống hoặc "undefined", câu lỗi chung chung, số đếm sai, lưu bị từ chối. |
| **5. Chức năng biến mất** | Mục trên menu tự ẩn, không báo lỗi gì. |

Khung app (`SessionGuard`, `BottomNav`, `OfflineBanner`, `Splash`) gần như không đọc dữ liệu backend. Lỗi tải quyền ở `SessionGuard` bị bỏ qua. Vì vậy mức 2 hiếm gặp; đa số thay đổi rơi vào mức 3 và 4.

---

## 1. Đăng nhập và phiên: mức 1

Phiên mobile nhận từ `POST api/auth/zalo/link`, `POST api/auth/zalo/login` và `POST api/auth/refresh`. Cả ba trả cùng một dạng `AuthTokens` (`src/features/auth/models/Session.ts`).

| Backend đổi | Hậu quả | Chỗ trong mobile |
|---|---|---|
| Đổi tên hoặc bỏ `accessToken` | Mọi request gửi `Bearer undefined` và bị 401. Làm mới phiên vẫn ra token rỗng, nên không mở được màn nào cần đăng nhập. | `src/services/httpClient.ts:28`, `:97` |
| Đổi tên `refreshToken` hoặc `refreshTokenExpiresAt` | Mở app lại thì phiên đã lưu bị bỏ, phải vào lại. Làm mới phiên hỏng sau 15 phút. | `sessionService.ts:40-41` (`restoreSession`), `:97-117` |
| Đổi tên `accessTokenExpiresAt` | App coi token luôn hết hạn, làm mới trước mọi request. Vẫn chạy nhưng chậm và tốn request. | `sessionService.ts:89` (`isAccessTokenFresh`) |
| Đổi `accountId`, `subjectType` | Không tải quyền; menu và trang chủ sai | `SessionGuard.tsx`, `featureAccess.ts` |
| Đổi route `api/auth/refresh` hoặc `api/auth/zalo/*` | Không ai liên kết hay vào lại được | `linkService.ts`, `sessionService.ts` |
| Đổi mã lỗi `ZALO_*` (`ZALO_APPROVAL_PENDING`, `ZALO_REQUEST_REJECTED` kèm `reason`, `ZALO_PHONE_NOT_FOUND`…) | Màn liên kết hiện câu chung chung; thương lái chờ duyệt không biết mình đang chờ | `src/utils/errorText.ts` (`SERVER_TEXT`) |
| Đổi `status: "PENDING_APPROVAL"` của `zalo/trader-requests` | Gửi yêu cầu thương lái xong không hiện đúng trạng thái | `models/LinkAccount.ts` |

## 2. Quyền và menu: mức 3 và 5

Menu dựng từ `GET api/me/permissions` (`src/features/auth/models/Permissions.ts`).

| Backend đổi | Hậu quả | Chỗ trong mobile |
|---|---|---|
| Đổi tên hoặc bỏ `functions`, hay `functions[].actions` thành `null` | Trang chủ, nhóm menu và Tài khoản lỗi khi vẽ (gọi `.some()` trên giá trị rỗng) | `permissionsService.ts:21` (`hasFunction`) |
| Đổi tên hoặc bỏ `grants`, hay `grants[].role` thành `null` | Trang chủ và Tài khoản lỗi khi vẽ | `featureAccess.ts:79`, `:89` |
| **Đổi tên vai trò** (chữ "Zone Manager") | Quản lý vùng bị coi là nhân viên thường, mất các ô chức năng của vai trò. Mobile nhận vai trò bằng cách tìm chữ "zone manager", "quản lý vùng" trong tên (mobile không có vai trò Kế toán). | `featureAccess.ts:79-80` |
| Đổi một trong 19 mã chức năng (`CULTIVATION_CYCLES`, `HARVEST_PLANS`, `WORK_ASSIGNMENTS`, `ATTENDANCE`, `SALES_ORDERS`, `CUSTOMER_DEBTS`, `CUSTOMER_PAYMENTS`, `PURCHASE_REQUESTS`…) | Chức năng đó tự ẩn khỏi menu (mức 5) | `featureAccess.ts` (`FEATURE_ACCESS`) |
| Đổi tên hành động (`View`, `Create`, `Edit`…) | Nút thao tác ẩn dù người dùng có quyền | các màn kiểm `actions` |

## 3. Thêm giá trị mới cho trạng thái hoặc loại: có chỗ sập

Mobile tra chữ hiển thị theo giá trị backend gửi (ví dụ `"Withdrawn"` thành "Đã thu hồi"). Bảng tra khai báo `Record<KiểuHợp, …>`, nên TypeScript coi kết quả luôn có, và nhiều chỗ không viết dự phòng `??`. Backend thêm một giá trị mới thì kết quả tra là `undefined`.

### Sập màn (mức 3): đọc tiếp thuộc tính của kết quả

| Giá trị backend gửi | Chỗ sập | Màn bị lỗi |
|---|---|---|
| `originState` của lô (`OriginState`) | `src/features/traceability/pages/LotTracePage.tsx:240` (`origin.text`) | Truy vết lô |
| `originState` của lô | `src/features/traceability/pages/LotTraceSearchPage.tsx:75` (`origin.text`) | Tìm lô để truy vết (cả danh sách) |
| `status` của kế hoạch ngày làm (`PlanStatus`) | `src/features/farming/pages/SeedingPage.tsx:195` (`planStatus(...).text`) | Thả giống |
| `type` của yêu cầu nhân viên (`EmployeeRequestType`) | `src/features/workforce/pages/MyWorkPage.tsx:135` (`.toLowerCase()`) | Hộp "Hủy yêu cầu" trong Công việc của tôi |
| `paymentStatusCode` của lần thanh toán (`PENDING_TRANSFER`, `COMPLETED`, `CANCELLED`) | `src/features/sales/pages/PayInvoicePage.tsx:28-32` | Không sập. Nhưng giá trị khác `PENDING_TRANSFER` bị coi là **đã hủy**, nên thương lái không trả tiền được. |

### Chữ trống, không sập (mức 4)

| Giá trị | Chỗ |
|---|---|
| `subjectType` | `AccountPage.tsx:102`, `ProfilePage.tsx:109` |
| `kind` của kế hoạch ngày làm | `WorkDayPlansPage.tsx:62`, `WorkDayPlanDetail.tsx:96`, `InvitationCard.tsx:11` |
| `kind` của khoản thu tiền khách | `CustomerPaymentDetailPage.tsx:80` |
| `status` kế hoạch, `state` người được mời (nhãn trống) | `PurchaseWorkPlan.tsx:20`, `WorkDayPlanDetail.tsx:97`, `WorkDayPlansPage.tsx:64`, `PlanMembers.tsx:82` |
| `type` yêu cầu nhân viên | `LeaveRequestsPage.tsx:96`, `:107`, `MyWorkPage.tsx:126`, `ScanRequestSheet.tsx:51` |
| Lý do chặn khiếu nại, chặn công bố lô | `ClaimFormPage.tsx:174`, `MyInvoicesPage.tsx:104`, `LotTracePage.tsx:300` |
| Loại dòng sổ công nợ nhà cung cấp, đề nghị bồi thường, giới tính | `SupplierDebtPage.tsx:213`, `claimText.ts:35`, `CustomerDetailPage.tsx:94` |
| Chỉ số nước (đơn vị trống) | `src/features/farming/utils/waterText.ts:15` |

### Đã có dự phòng, an toàn

- `statusLabel()` (hiện "Trạng thái khác").
- Giấy tờ: `LICENSE_STATE`, `DOCUMENT_TYPE`.
- Mua hàng: `SUPPLIER_TYPE`, `PAYMENT_METHOD`, `INPUT_GROUP`.
- `WATER_ALERT`, `PERMISSION_ACTION`.

## 4. Đổi tên, bỏ trường, hoặc mảng thành `null`: mức 3

Màn nào đọc trường bị đổi thì màn đó báo lỗi. Đặc biệt là mảng: mobile gọi thẳng `.map()` và `.length`, không có `?? []`.

| Backend đổi | Màn bị lỗi |
|---|---|
| `items` của trang dữ liệu (`Paged<T>`: `items`, `page`, `pageSize`, `total`) | Mọi danh sách có phân trang (kiểu này dùng ở 25 chỗ) |
| Trang truy xuất công khai `GET api/public/provenance/{mã}`: `cooperative`, `cooperative.certifications[]`, `lots[]`, `lots[].products[]`, `lots[].origin.seedings[]`, `products[].photoUrls[]` | **Màn truy xuất của người tiêu dùng**, không cần đăng nhập, cũng là màn Zalo xem khi duyệt. Chỗ đọc: `ProvenanceView.tsx:33`, `:78-81`; `ProvenanceCooperativeBlock.tsx:54-58`; `ProvenanceLotCard.tsx:18-19`, `:65-67`. |
| Thanh toán `POST api/me/invoices/{id}/checkout`, `GET api/me/checkouts/{id}`: `qr` thành `null` | Màn thanh toán lỗi (`PayInvoicePage.tsx:218-221` đọc `qr.bankBin`, `qr.accountNumber`…) |
| Thanh toán: đổi `checkout` (tham số Checkout SDK kèm `mac`) | Zalo từ chối tạo đơn, thương lái không trả tiền được |
| Thanh toán: đổi `paidInFull` | Trả đủ rồi nhưng app hiện "trả một phần" |

**Không sập:**
- Ngày giờ và số tiền rỗng: `src/utils/format.ts` hiện "—".
- Ngày sai dạng: hiện "Invalid Date".
- Thông tin HTX (`api/public/landing`): thiếu trường thì dùng giá trị của app.

## 5. Mã lỗi: mức 4, câu chung chung thay cho câu đúng

Backend trả lỗi dạng ProblemDetails (`src/OMTS.Api/Common/ProblemResults.cs`):
- `code`: mã mới theo SRS 27/10, ví dụ `MSG-GEN-03`, `MSG-SALE-10`;
- `legacyCode`: mã cũ `MSGnn`, chỉ gửi **"for one release"**;
- `field`, `parameters` khi có.

Mobile đọc `legacyCode` trước `code` (`src/services/httpClient.ts:71`). Mã nào chưa có chữ trong `SERVER_TEXT` thì hiện câu chung chung, kể cả khi `detail` của máy chủ đã là tiếng Việt (`src/utils/errorText.ts:523-528`).

| Backend đổi | Hậu quả |
|---|---|
| **Bỏ `legacyCode`** (backend đã báo trước) | 14 mã cũ mobile đang dịch sẽ thành câu chung chung: `MSG01`, `MSG03`, `MSG08`, `MSG11`, `MSG12`, `MSG13`, `MSG20`, `MSG22`, `MSG28`, `MSG59`, `MSG61`, `MSG67`, `MSG68`, `MSG69`. `MSG02` vẫn hiện đúng vì app suy ra từ mã 403. Cần thêm chữ cho mã mới tương ứng trước khi backend bỏ. |
| Thêm mã lỗi mới | Câu chung chung. Hôm nay đã có ở `MSG-HARVEST-06` (ghi thu hoạch ngoài kế hoạch), `MSG-HARVEST-07` (lô chưa cân), `MSG-SALE-25` (lô không đủ kg), `MSG-SALE-26` (khách lẻ chưa chuyển đủ tiền); máy chủ gửi câu tiếng Việt nhưng app không hiện. |
| Đổi tên trường trong lỗi kiểm dữ liệu (`field`, `errors`) | Hiện "Thông tin đã nhập" thay cho tên ô cụ thể |
| Đổi tên khóa trong `parameters` | Câu lỗi thiếu số liệu (ví dụ số kg còn lại) |
| Bỏ 401 khi phiên hết hạn, hoặc đổi 403 | App không nhận ra phiên hết hạn (MSG19) hay thiếu quyền (MSG02) |

Mã cũ vẫn gửi trong `code` (không phụ thuộc `legacyCode`): `MSG04`, `MSG05`, `MSG06`, `MSG19`, `MSG57`, `MSG58`, các mã `ZALO_*`, `NOT_FOUND`, `TOO_MANY_REQUESTS`, `UNEXPECTED_ERROR`. Năm mã `MSG21`, `MSG23`, `MSG24`, `MSG41`, `MSG45` trong `SERVER_TEXT` backend không còn gửi.

## 6. Thông báo: mức 4, không sập

Chỗ dựng câu: `src/features/notifications/utils/notificationKinds.ts`.

| Backend đổi | Hậu quả |
|---|---|
| Thêm loại thông báo (`NotificationTypes`) | Hộp thư hiện "Thông báo mới", bấm vào không mở màn nào |
| Đổi tên khóa trong `messageParams` | Câu thiếu phần, có thể mở sai màn hoặc không mở |
| Đổi câu tiếng Anh cố định của `MINI_APP_NOTIFICATION` (luống, ươm giống) | Không đọc được câu, hiện câu ngắn của loại |

Hàm dựng câu đã kiểm kiểu từng tham số nên không sập.

## 7. Đường dẫn, ID trạng thái, giá trị gửi lên: mức 4

| Backend đổi | Hậu quả |
|---|---|
| Đổi hoặc bỏ route | Màn đó báo lỗi tải, có "Thử lại"; không sập |
| Đánh lại số ID trạng thái (mobile viết cứng 17 số, ví dụ `INVOICE_CANCELLED = 3502`, `DRAFT_RECEIPT = 1701`, `ISSUE_COMPLETED = 3902`, `STATUS_IN_USE = 101`) | Lọc danh sách sai, nhãn trạng thái sai, số đếm trang chủ của Chủ HTX sai |
| Đổi tên giá trị mobile gửi lên (`"BankTransfer"`, `"Cash"`, loại yêu cầu nghỉ…) | Lưu bị từ chối (400) |
| Siết giới hạn độ dài (mobile chặn trước ở `MAX_NOTE = 500`, `MAX_REASON = 1000`, `MAX_ORDER_LINES = 100`…) | Nhập đúng giới hạn của app vẫn bị máy chủ từ chối |
| Đổi cách dùng `rowVersion` | Sửa kế hoạch thu hoạch, phiếu bị báo xung đột (MSG06) |

---

## Đề xuất để bớt sập (chưa làm)

Theo thứ tự đáng làm:
1. Thêm dự phòng ở 3 chỗ sập của mục 3: `ORIGIN_STATE` (2 chỗ), `planStatus(...).text` ở `SeedingPage`, `REQUEST_TYPE_TEXT[...].toLowerCase()` ở `MyWorkPage`. Cho bảng tra dùng chung một hàm có giá trị mặc định, như `statusLabel()`.
2. `errorText`: mã lạ mà `detail` là tiếng Việt thì hiện `detail`.
3. Thêm chữ cho mã mới thay 14 mã cũ ở mục 5, trước khi backend bỏ `legacyCode`.
4. Màn truy xuất công khai và màn thanh toán: đọc mảng bằng `?? []`, kiểm `qr` trước khi vẽ. Đây là hai màn đáng giữ nhất: một màn Zalo duyệt nhìn thấy, một màn có tiền.
5. Nhận vai trò Quản lý vùng theo mã quyền thay vì tìm chữ trong tên vai trò, nếu backend có trường mã vai trò.

## Khi backend đổi dữ liệu trả về

Ngoài file model tương ứng, cần sửa thêm các chỗ sau:

| Backend đổi | Sửa ở mobile |
|---|---|
| Thêm giá trị trạng thái hoặc loại | Bảng tra chữ tương ứng (mục 3) |
| Thêm mã lỗi | `SERVER_TEXT` trong `src/utils/errorText.ts` |
| Thêm loại thông báo | `KINDS` trong `notificationKinds.ts` |
| Thêm mã chức năng | `FEATURE_ACCESS` trong `featureAccess.ts` |
| Đổi ID trạng thái | Các hằng số ID ở mục 7 |
