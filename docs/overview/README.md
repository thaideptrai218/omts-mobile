# Tổng quan chức năng và luồng OMTS Mobile

Bản đọc mã ngày 12/12/2026. Mobile lấy từ `develop` tại `8431c27` cộng các thay đổi chưa commit trong thư mục làm việc. Backend đối chiếu từ `origin/develop` tại `e02c0317`. Chưa đối chiếu SRS và chưa thử trên thiết bị Zalo.

## Mục lục

Mỗi dòng màn hình tương ứng một route trong bảng của tệp. Màn Duyệt thương lái xuất hiện ở cả 01 và 02. Tệp 90 tổng hợp lại các chỗ hở đã ghi ở 01–06.

| Tệp | Nội dung | Màn | Luồng | Chỗ hở |
|---|---|---|---|---|
| [00-ke-hoach.md](00-ke-hoach.md) | Phạm vi, mẫu và tiêu chí đối chiếu. | 0 | 0 | 0 |
| [01-vao-app-va-dieu-huong.md](01-vao-app-va-dieu-huong.md) | Vào app, liên kết tài khoản, điều hướng và thông báo. | 11 | 6 | 6 |
| [02-to-chuc.md](02-to-chuc.md) | Nhân viên, vai trò, hồ sơ HTX, duyệt thương lái và báo cáo. | 13 | 6 | 4 |
| [03-nhan-cong.md](03-nhan-cong.md) | Kế hoạch ngày làm, lời mời, chấm công và nghỉ phép. | 7 | 6 | 3 |
| [04-mua-hang-va-vat-tu.md](04-mua-hang-va-vat-tu.md) | Nhà cung cấp, phiếu nhập, trả hàng, công nợ và vật tư. | 17 | 5 | 5 |
| [05-vung-nuoi-va-nuoi-trong.md](05-vung-nuoi-va-nuoi-trong.md) | Vùng, bè, vòng đời nuôi, kế hoạch thu hoạch và truy vết. | 56 | 8 | 9 |
| [06-ban-hang-va-thu-tien.md](06-ban-hang-va-thu-tien.md) | Yêu cầu mua, đơn, cân, hóa đơn, thu tiền và khiếu nại. | 37 | 8 | 6 |
| [90-cho-ho.md](90-cho-ho.md) | Bảng gộp theo mức, câu hỏi mở và nhóm gợi ý phiếu sửa. | 0 | 0 | 33 |

Tổng cộng 33 chỗ hở, gồm 9 Cao, 18 Vừa và 6 Thấp.

## Ký hiệu

- `(mới, chưa commit)` — tệp của màn được liệt kê với `??` trong `git status --short`.
- `(không thấy ở BE)` — không tìm thấy cặp phương thức và đường dẫn ở commit backend dùng đối chiếu.
- `(suy luận)` — hệ quả suy ra từ mã và điều kiện quyền/trạng thái.
- `đã kiểm` — đã lần lại đường gọi hoặc điều hướng trong mã theo nghiệm thu.
- **Cao** — người có quyền hợp lệ không hoàn tất được thao tác hoặc luồng.
- **Vừa** — lối vào hiện cho người thiếu quyền, hoặc màn thiếu phản hồi tải/lỗi, lối vào hay dữ liệu phù hợp.
- **Thấp** — chữ, tên gọi hoặc tài liệu lệch với luồng hiện tại.

## Ma trận vai trò × chức năng

Mỗi hàng là một `FeatureKey` trong `FEATURES`. `có` nghĩa là có mục trên Tổng quan hoặc menu theo vai trò/loại tài khoản. `theo quyền` nghĩa là mục thuộc bộ của vai trò và còn cần mã chức năng trong `FEATURE_ACCESS`. Ô trống nghĩa là mục đó không hiện riêng. Ma trận dùng `ROLES`, `roleMenu` và các ô mở trực tiếp trong `HomePage`.

| Chức năng (`FeatureKey`) | Chủ HTX | Quản lý vùng | Nhân viên | Thương lái | Chưa liên kết |
|---|---|---|---|---|---|
| Hôm nay (`workPlans`) | theo quyền | theo quyền |  |  |  |
| Công việc của tôi (`myWork`) | có | có | có |  |  |
| Duyệt nghỉ phép (`leaveRequests`) | có |  |  |  |  |
| Cài đặt chấm công (`attendanceSettings`) | có |  |  |  |  |
| Vùng nuôi (`zones`) | có |  |  |  |  |
| Chu kỳ nuôi (`cycles`) | theo quyền | theo quyền |  |  |  |
| Ươm giống (`nursery`) | theo quyền | theo quyền |  |  |  |
| Thả giống (`seeding`) | theo quyền | theo quyền |  |  |  |
| Nhật ký nuôi (`cultivationLog`) | theo quyền | theo quyền | theo quyền |  |  |
| Chỉ số nước (`water`) | theo quyền | theo quyền | theo quyền |  |  |
| Chi phí vật tư bè (`raftMaterials`) | có |  |  |  |  |
| Phân công và chấm công (`assignments`) | theo quyền | theo quyền | theo quyền |  |  |
| Chấm công (`attendance`) | theo quyền | theo quyền | theo quyền |  |  |
| Lịch làm việc (`schedule`) |  |  |  |  |  |
| Kế hoạch thu hoạch (`harvestPlans`) | theo quyền | theo quyền |  |  |  |
| Cân tại cảng (`portWeighing`) | có |  |  |  |  |
| Đơn đặt hàng (`customerOrders`) | có | theo quyền |  |  |  |
| Hóa đơn bán (`invoices`) | có | theo quyền |  |  |  |
| Yêu cầu mua (`salesOrders`) | theo quyền |  |  |  |  |
| Sản phẩm bán (`salesProducts`) | có |  |  |  |  |
| Công nợ (`receivables`) | theo quyền |  |  |  |  |
| Phiếu thu (`receipts`) | theo quyền |  |  |  |  |
| Tiền chờ xác nhận (`reconcile`) | theo quyền |  |  |  |  |
| Hoàn tiền (`refunds`) | theo quyền |  |  |  |  |
| Nhân sự (`staff`) | theo quyền |  |  |  |  |
| Báo cáo sản lượng (`reports`) | theo quyền |  |  |  |  |
| Mua hàng của tôi (`orders`) |  |  |  | có |  |
| Thanh toán (`payment`) |  |  |  |  |  |
| Phiếu cân (`weighSlips`) |  |  |  | có |  |
| Hóa đơn của tôi (`myInvoices`) |  |  |  | có |  |
| Khiếu nại (`claims`) | có | theo quyền |  | có |  |
| Tài khoản (`accounts`) | có |  |  |  |  |
| Vai trò (`permissions`) | có |  |  |  |  |
| Lịch sử thao tác (`auditLog`) | có |  |  |  |  |
| Cài đặt (`settings`) |  |  |  |  |  |
| Nhà cung cấp (`suppliers`) | có | theo quyền | theo quyền |  |  |
| Phiếu nhập (`purchases`) | có | theo quyền | theo quyền |  |  |
| Trả tiền nhà cung cấp (`supplierPayments`) | có |  |  |  |  |
| Danh mục vật tư (`inputItems`) | có |  |  |  |  |
| Xuất dùng vật tư (`inputUses`) | có | theo quyền |  |  |  |
| Duyệt thương lái (`traderRequests`) | có |  |  |  |  |
| Hồ sơ HTX (`cooperative`) | có |  |  |  |  |
| Khách hàng (`customers`) | theo quyền | theo quyền |  |  |  |
| Vật tư sử dụng (`materialUsage`) | theo quyền | theo quyền |  |  |  |
| Cài đặt lô hàu (`harvestSettings`) | có |  |  |  |  |
| Tài khoản nhận tiền (`bankAccount`) | có |  |  |  |  |
| Lô giống (`seedLots`) | theo quyền | theo quyền |  |  |  |
| Lô thu hoạch (`harvestLots`) | theo quyền | theo quyền |  |  |  |
| Xuất hủy hàu (`oysterDisposals`) | theo quyền | theo quyền |  |  |  |
| Truy vết lô hàu (`lotTrace`) | có | theo quyền |  |  |  |
| Truy xuất (`trace`) | có | có |  | có | có |

- `roleKeyFor` không bao giờ trả về `admin` (xem [01-3](01-vao-app-va-dieu-huong.md#chỗ-hở)). Tài khoản chỉ có vai trò Kế toán dùng bộ của Nhân viên, vẫn lọc theo quyền được cấp.
- `roleMenu` lọc quyền trước rồi giữ mục đầu tiên cùng đích. `attendance` hiện riêng khi có quyền chấm công và mục `assignments` không qua bộ lọc. `schedule` trùng đích với `myWork`, còn `payment` trùng với `myInvoices`; các thao tác tương ứng mở trong màn được giữ.
- Thương lái thấy Mua hàng của tôi và nhân viên thấy Công việc của tôi qua ô riêng trên Tổng quan. Người chưa liên kết có ô tra cứu công khai. Quyền hiển thị menu không thay thế kiểm tra quyền trên màn và backend.
