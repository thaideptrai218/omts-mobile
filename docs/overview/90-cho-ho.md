# 90. Chỗ hở

Cập nhật 15/12/2026: đã sửa 31 chỗ hở trên nhánh `feature/web-parity-review-fixes`; `01-4` chờ HTX duyệt điều khoản, `06-1` để web làm.

Có 33 chỗ hở, gồm 9 Cao, 18 Vừa và 6 Thấp. Tệp khu vực giữ mô tả đầy đủ và các nguồn đối chiếu.

| Mã | Mức | Khu vực | Mô tả ngắn | Tệp chính | Tình trạng (15/12/2026) |
|---|---|---|---|---|---|
| 01-5 | Cao | [Vào app và điều hướng](01-vao-app-va-dieu-huong.md) | Deeplink `?origin=` mở Tổng quan mà không tự tra cứu. | `src/main.tsx:27` | Đã sửa. |
| 03-1 | Cao | [Nhân công](03-nhan-cong.md) | Nút duyệt yêu cầu nhân viên chỉ hiện cho Chủ HTX, dù backend cho phép theo quyền vùng. | `src/features/workforce/pages/LeaveRequestsPage.tsx:42` | Đã sửa. |
| 03-2 | Cao | [Nhân công](03-nhan-cong.md) | Bảng phân công cho `ATTENDANCE` vào rồi tải dữ liệu cần `WORK_ASSIGNMENTS/View`. | `src/features/workforce/components/WorkforceGate/WorkforceGate.tsx:21` | Đã sửa. |
| 05-1 | Cao | [Vùng nuôi và nuôi trồng](05-vung-nuoi-va-nuoi-trong.md) | Phiếu xuất hủy gọi API lịch sử chưa có, rồi hiện danh sách rỗng. | `src/features/farming/pages/OysterDisposalPage.tsx:85` | Đã sửa. |
| 05-2 | Cao | [Vùng nuôi và nuôi trồng](05-vung-nuoi-va-nuoi-trong.md) | Tab Thu hoạch trong Lịch sử bè bị chặn nếu thiếu quyền xem chu kỳ. | `src/features/farming/pages/RaftDetailPage.tsx:106` | Đã sửa. |
| 05-3 | Cao | [Vùng nuôi và nuôi trồng](05-vung-nuoi-va-nuoi-trong.md) | Kế hoạch thu hoạch cần thêm `HARVESTS/View` để đọc danh sách đang thực hiện. | `src/utils/featureAccess.ts:26` | Đã sửa. |
| 05-4 | Cao | [Vùng nuôi và nuôi trồng](05-vung-nuoi-va-nuoi-trong.md) | Lối ghi nhật ký đi bè phải qua màn chọn bè cần quyền xem chu kỳ. | `src/features/farming/pages/CultivationLogListPage.tsx:29` | Đã sửa. |
| 06-1 | Cao | [Bán hàng và thu tiền](06-ban-hang-va-thu-tien.md) | Mobile chỉ có hủy khoản chưa rõ khách, chưa có gắn hồ sơ hoặc ghi trả lại. | `src/features/finance/pages/AwaitingPaymentsPage.tsx:57` | Không sửa: chủ dự án chốt 15/12/2026 để web làm. |
| 06-2 | Cao | [Bán hàng và thu tiền](06-ban-hang-va-thu-tien.md) | Form hóa đơn tải lô cùng dữ liệu chính và bị chặn nếu thiếu `HARVESTS/View`. | `src/features/sales/pages/InvoiceFormPage.tsx:42` | Đã sửa. |
| 01-1 | Vừa | [Vào app và điều hướng](01-vao-app-va-dieu-huong.md) | Đánh dấu đã đọc tại chỗ, bỏ qua lỗi ghi lên server. | `src/features/notifications/pages/InboxPage.tsx:53` | Đã sửa. |
| 01-2 | Vừa | [Vào app và điều hướng](01-vao-app-va-dieu-huong.md) | Tổng quan Chủ HTX có thể thiếu mục khi nguồn dữ liệu lỗi. | `src/features/dashboard/services/ownerSummaryService.ts:15` | Đã sửa. |
| 01-3 | Vừa | [Vào app và điều hướng](01-vao-app-va-dieu-huong.md) | Bộ mục quản trị và `settings` không có vai trò thực tế trả về. | `src/constants/roles.ts:34` | Đã sửa. |
| 01-6 | Vừa | [Vào app và điều hướng](01-vao-app-va-dieu-huong.md) | Tải quyền lỗi có thể làm Tổng quan chờ mãi. | `src/features/auth/components/SessionGuard/SessionGuard.tsx:61` | Đã sửa. |
| 02-1 | Vừa | [Tổ chức](02-to-chuc.md) | Hồ sơ nhân viên hiện lối mở tài khoản cho người thiếu quyền Chủ HTX. | `src/features/organization/pages/EmployeeDetailPage.tsx:123` | Đã sửa. |
| 02-2 | Vừa | [Tổ chức](02-to-chuc.md) | Menu Quản lý vùng thiếu lối vào báo cáo sản lượng có quyền đọc. | `src/utils/featureAccess.ts:38` | Đã sửa. |
| 02-3 | Vừa | [Tổ chức](02-to-chuc.md) | Báo cáo ẩn bộ chọn vùng khi tải vùng lỗi. | `src/features/reports/pages/ReportsPage.tsx:29` | Đã sửa. |
| 02-4 | Vừa | [Tổ chức](02-to-chuc.md) | Bộ lọc lịch sử thao tác thiếu phản hồi khi tải danh mục hoặc vùng lỗi. | `src/features/audit/pages/AuditLogPage.tsx:29` | Đã sửa. |
| 03-3 | Vừa | [Nhân công](03-nhan-cong.md) | Lần quét bị đánh dấu đã gửi trước khi POST xong. | `src/features/workforce/utils/attendanceScanFlow.ts:24` | Đã sửa. |
| 04-1 | Vừa | [Mua hàng và vật tư](04-mua-hang-va-vat-tu.md) | Nút thêm/sửa nhà cung cấp hiện cả cho người chỉ được xem. | `src/features/purchasing/pages/SuppliersPage.tsx:37` | Đã sửa. |
| 04-2 | Vừa | [Mua hàng và vật tư](04-mua-hang-va-vat-tu.md) | Nút lập phiếu nhập hiện cả cho người thiếu quyền tạo. | `src/features/purchasing/pages/PurchasesPage.tsx:58` | Đã sửa. |
| 04-3 | Vừa | [Mua hàng và vật tư](04-mua-hang-va-vat-tu.md) | Danh sách nhà cung cấp hiện lối Công nợ cho người thiếu quyền xem công nợ. | `src/features/purchasing/pages/SuppliersPage.tsx:42` | Đã sửa. |
| 05-5 | Vừa | [Vùng nuôi và nuôi trồng](05-vung-nuoi-va-nuoi-trong.md) | Chỉ số nước hiện nút chụp/chọn ảnh cho người chỉ được xem. | `src/features/farming/pages/WaterPage.tsx:173` | Đã sửa. |
| 05-6 | Vừa | [Vùng nuôi và nuôi trồng](05-vung-nuoi-va-nuoi-trong.md) | Nhật ký theo chu kỳ hiện nút ghi theo trạng thái thay vì quyền tạo nhật ký. | `src/features/farming/pages/CultivationLogsPage.tsx:42` | Đã sửa. |
| 05-7 | Vừa | [Vùng nuôi và nuôi trồng](05-vung-nuoi-va-nuoi-trong.md) | Bộ lọc vùng dùng chung không phản hồi lỗi tải danh sách. | `src/features/farming/components/ZoneFilter/ZoneFilter.tsx:7` | Đã sửa. |
| 06-3 | Vừa | [Bán hàng và thu tiền](06-ban-hang-va-thu-tien.md) | Lối mở hóa đơn từ phiếu thu và mở đơn từ hóa đơn thiếu kiểm quyền đọc. | `src/features/finance/pages/CustomerPaymentDetailPage.tsx:112` | Đã sửa. |
| 06-4 | Vừa | [Bán hàng và thu tiền](06-ban-hang-va-thu-tien.md) | Chi tiết đơn tải kế hoạch thu cho cả người thiếu quyền xem kế hoạch. | `src/features/sales/pages/SalesOrderDetailPage.tsx:71` | Đã sửa. |
| 06-5 | Vừa | [Bán hàng và thu tiền](06-ban-hang-va-thu-tien.md) | Lỗi tải khiếu nại được coi như danh sách trống, có thể hiện sai nút gửi. | `src/features/sales/pages/MyInvoicesPage.tsx:51` | Đã sửa. |
| 01-4 | Thấp | [Vào app và điều hướng](01-vao-app-va-dieu-huong.md) | Điều khoản đã hiện trong app nhưng còn ở trạng thái bản nháp. | `src/features/account/pages/AccountPage.tsx:150` | Còn mở: chờ HTX duyệt nội dung điều khoản, không phải việc code. |
| 04-4 | Thấp | [Mua hàng và vật tư](04-mua-hang-va-vat-tu.md) | Tài liệu cũ ghi sai đường API công nợ nhà cung cấp. | `docs/owner-features.md:32` | Đã sửa tài liệu 15/12/2026. |
| 04-5 | Thấp | [Mua hàng và vật tư](04-mua-hang-va-vat-tu.md) | Tài liệu cũ ghi đường trả hàng khác đường Mobile đang gọi. | `docs/owner-features.md:51` | Đã sửa tài liệu 15/12/2026. |
| 05-8 | Thấp | [Vùng nuôi và nuôi trồng](05-vung-nuoi-va-nuoi-trong.md) | Nút Đem ươm lô này mở chọn kế hoạch mà không truyền lô. | `src/features/farming/pages/SeedLotPage.tsx:49` | Đã sửa. |
| 05-9 | Thấp | [Vùng nuôi và nuôi trồng](05-vung-nuoi-va-nuoi-trong.md) | Tài liệu cũ đặt API ghi thả dưới chu kỳ, Mobile ghi theo bè. | `docs/owner-features.md:27` | Đã sửa tài liệu 15/12/2026. |
| 06-6 | Thấp | [Bán hàng và thu tiền](06-ban-hang-va-thu-tien.md) | Tài liệu cũ gọi Thanh toán là mục riêng, menu giữ Hóa đơn của tôi vì cùng đích. | `docs/owner-features.md:144` | Đã sửa tài liệu 15/12/2026. |

## Cần chủ dự án xác nhận

Đã trả lời ngày 15/12/2026: `03-1` cho cả Quản lý vùng duyệt; `06-1` để web làm.

- `03-1` — Mobile có chủ ý giới hạn duyệt yêu cầu nhân viên cho Chủ HTX, dù backend cho phép một số tài khoản có `ATTENDANCE/Edit` theo vùng không? [Nhân công](03-nhan-cong.md#chỗ-hở)
- `06-1` — Mobile có cần xử lý khoản chưa rõ khách bằng cách gắn hồ sơ/phân bổ hoặc ghi trả lại, hay các thao tác đó thuộc bản web? [Bán hàng và thu tiền](06-ban-hang-va-thu-tien.md#chỗ-hở)

## Nhóm gợi ý cho phiếu sửa

- Luồng mở app và lịch sử bản ghi (`01-5`, `05-1`) — Nối token truy xuất ở lần mở app vào màn tra cứu và nối lịch sử phiếu xuất hủy vào API có hợp đồng rõ.
- Phạm vi thao tác (`03-1`, `06-1`) — Sau khi có quyết định, đồng bộ thao tác duyệt yêu cầu và xử lý khoản chưa rõ khách theo quyền đã chốt.
- Quyền tải dữ liệu chính và lối vào (`02-2`, `03-2`, `05-2`, `05-3`, `05-4`, `06-2`) — Chọn nguồn dữ liệu và lối vào theo quyền của công việc mà người dùng được phép làm.
- Nút hoặc khối dữ liệu dành cho quyền khác (`02-1`, `04-1`, `04-2`, `04-3`, `05-5`, `05-6`, `06-3`, `06-4`) — Kiểm hành động và phạm vi trước khi hiện nút hoặc tải khối dữ liệu.
- Phản hồi lỗi và trạng thái (`01-1`, `01-2`, `01-6`, `02-3`, `02-4`, `03-3`, `05-7`, `06-5`) — Hiện lỗi đúng nơi và chỉ cập nhật trạng thái đã gửi hoặc đã đọc theo kết quả lưu.
- Menu, chữ và tài liệu (`01-3`, `01-4`, `04-4`, `04-5`, `05-8`, `05-9`, `06-6`) — Đối chiếu các mục menu, đích điều hướng, điều khoản và mô tả API với luồng đã chốt.
