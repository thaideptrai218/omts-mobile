# 05. Vùng nuôi và nuôi trồng

## Tóm tắt

Khu vực này quản lý vùng, bè, luống, giấy tờ và các bản ghi từ khi nhận lô giống đến khi thu được lô hàu. Chủ HTX quản lý cấu hình và các bước cần phê duyệt, còn người được cấp quyền thao tác theo chức năng và phạm vi vùng. Kế hoạch thu hoạch được mô tả từ phía nuôi trồng, đến bước ghi lô từng bè. Cột API đối chiếu phương thức và đường dẫn với backend `origin/develop` (`e02c0317`).

## Bảng màn hình

Các route dưới đây cần phiên theo `SessionGuard`. Quyền thấy mục ở Tổng quan lấy từ `src/utils/featureAccess.ts` và `src/constants/roles.ts`. Quyền trên từng bản ghi còn phụ thuộc vùng, trạng thái và các cờ do backend trả.

| Màn | Đường dẫn | Tệp trang | Ai mở được | Làm được gì | API | Đi tới |
|---|---|---|---|---|---|---|
| Bản đồ bè | `/manage/zones/:id/map` | `src/features/farming/pages/ZoneMapPage.tsx` | Chủ HTX từ mục Vùng nuôi, API giới hạn vùng được xem | Xem ranh giới và vị trí bè, chọn dấu bè. | `GET /api/zones/{zoneId}`, `GET /api/zones/{zoneId}/rafts` | Chi tiết bè |
| Ranh giới vùng | `/manage/zones/:id/boundary` | `src/features/farming/pages/ZoneBoundaryPage.tsx` | Chủ HTX để đọc ảnh và lưu ranh giới | Đọc sơ đồ, kiểm tra và sửa tọa độ, xem bè ngoài ranh giới. | `GET /api/zones/{zoneId}`, `GET /api/zones/{zoneId}/rafts`, `POST /api/zones/{zoneId}/boundary-scans`, `GET /api/zones/{zoneId}/boundary-scans/{scanId}`, `PUT /api/zones/{zoneId}/boundary` | Chi tiết vùng |
| Vùng nuôi | `/manage/zones` | `src/features/farming/pages/ZonesPage.tsx` | Menu `zones` cho Chủ HTX | Tìm và lọc vùng theo trạng thái. | `GET /api/zones` | Thêm hoặc chi tiết vùng |
| Thêm vùng | `/manage/zones/new` | `src/features/farming/pages/ZoneFormPage.tsx` | Chủ HTX để tạo và đọc ảnh | Nhập thông tin, có thể lấy tọa độ từ ảnh sơ đồ cấp phép, chọn vùng nếu ảnh có nhiều vùng. | `POST /api/zones/boundary-scans`, `GET /api/zones/boundary-scans/{scanId}`, `POST /api/zones`, `PUT /api/zones/{zoneId}/boundary` | Chi tiết vùng hoặc xử lý lưu ranh giới sau khi đã tạo |
| Chi tiết vùng | `/manage/zones/:id` | `src/features/farming/pages/ZoneDetailPage.tsx` | Mục menu và giấy tờ cho Chủ HTX. API vùng/bè giới hạn phạm vi. Đọc ngưỡng cần `WATER_MEASUREMENTS/View`. | Xem bè, giấy tờ, ngưỡng nước. Chủ HTX sửa ngưỡng, ngừng hoặc dùng lại vùng. | `GET /api/zones/{zoneId}`, `GET /api/zones/{zoneId}/rafts`, `GET /api/zones/{zoneId}/licenses`, `GET /api/zones/{zoneId}/water-thresholds`, `PUT /api/zones/{zoneId}/water-thresholds`, `POST /api/zones/{zoneId}/discontinue`, `POST /api/zones/{zoneId}/reactivate` | Bản đồ, ranh giới, sửa vùng, giấy tờ, bè, chỉ số nước |
| Sửa vùng | `/manage/zones/:id/edit` | `src/features/farming/pages/ZoneFormPage.tsx` | Chủ HTX để lưu | Sửa tên, địa điểm, diện tích và thông tin vùng. | `GET /api/zones/{zoneId}`, `PUT /api/zones/{zoneId}` | Chi tiết vùng |
| Thêm bè | `/manage/zones/:id/rafts/new` | `src/features/farming/pages/RaftFormPage.tsx` | Chủ HTX để tạo | Nhập thông tin, kích thước, số luống và tọa độ. Đọc ảnh phiếu bè hoặc lấy vị trí Zalo khi người dùng chọn. | `GET /api/zones/{zoneId}`, `POST /api/rafts/form-scans`, `GET /api/rafts/form-scans/{scanId}`, `POST /api/me/zalo-location`, `POST /api/zones/{zoneId}/rafts` | Chi tiết bè |
| Chi tiết bè | `/manage/rafts/:raftId` | `src/features/farming/pages/RaftDetailPage.tsx` | Có quyền xem bè trong vùng. Nút nghiệp vụ theo quyền. Chủ HTX sửa, đổi trạng thái và ảnh. | Xem hồ sơ bè, ảnh và lối vào luống, thu hoạch, lịch sử, nhật ký, vật tư và sửa truy xuất. | `GET /api/rafts/{raftId}`, `POST /api/rafts/{raftId}/photos`, `DELETE /api/rafts/{raftId}/photos/{photoId}`, `POST /api/rafts/{raftId}/discontinue`, `POST /api/rafts/{raftId}/resume` | Sửa bè và các màn nghiệp vụ của bè |
| Sửa bè | `/manage/rafts/:raftId/edit` | `src/features/farming/pages/RaftFormPage.tsx` | Chủ HTX để lưu | Sửa hồ sơ bè, đọc ảnh phiếu, chọn điểm hoặc dùng vị trí Zalo nếu có. | `GET /api/rafts/{raftId}`, `GET /api/zones/{zoneId}`, `POST /api/rafts/form-scans`, `GET /api/rafts/form-scans/{scanId}`, `POST /api/me/zalo-location`, `PUT /api/rafts/{raftId}` | Chi tiết bè |
| Các luống của bè (mới, chưa commit) | `/manage/rafts/:raftId/lanes` | `src/features/farming/pages/RaftLanesPage.tsx` | Từ chi tiết bè có `CULTIVATION_CYCLES/View`, theo vùng | Xem trạng thái và tiến độ các luống. | `GET /api/rafts/{raftId}/progress` | Chi tiết luống |
| Chi tiết luống (mới, chưa commit) | `/manage/rafts/:raftId/lanes/:laneNumber` | `src/features/farming/pages/LanePage.tsx` | Đọc tiến độ trong vùng. Mobile hiện thao tác nếu bè đang dùng và có `CULTIVATION_CYCLES/Edit`. | Xem tiến độ và sự cố. Báo hỏng, sửa, ngừng/dùng lại, ghi vật tư sửa, chỉnh phần trăm và bổ sung ảnh. | `GET /api/rafts/{raftId}`, `GET /api/rafts/{raftId}/progress`, `GET /api/rafts/{raftId}/lane-history`, `GET /api/farming-input-items`, `POST /api/rafts/{raftId}/lanes/{laneNumber}/report-damage`, `POST /api/rafts/{raftId}/lanes/{laneNumber}/repair`, `POST /api/rafts/{raftId}/lanes/{laneNumber}/out-of-service`, `POST /api/rafts/{raftId}/lanes/{laneNumber}/restore-service`, `PUT /api/rafts/{raftId}/lanes/{laneNumber}/progress`, `POST /api/rafts/{raftId}/lanes/{laneNumber}/incidents/{incidentId}/photos` | Chi tiết luống cập nhật |
| Lịch sử của bè (mới, chưa commit) | `/manage/rafts/:raftId/history` | `src/features/farming/pages/RaftHistoryPage.tsx` | Tab thả cần `CULTIVATION_CYCLES/View`, tab thu cần `HARVESTS/View` tại vùng | Lọc theo chu kỳ và xem phiên thả hoặc lô đã thu. | `GET /api/rafts/{raftId}`, `GET /api/rafts/{raftId}/cultivation-cycles`, `GET /api/cultivation-cycles/{cycleId}/seeding-records`, `GET /api/harvest-lots` | Thả giống của chu kỳ hoặc chi tiết lô thu |
| Thu hoạch của bè (mới, chưa commit) | `/manage/rafts/:raftId/harvest` | `src/features/farming/pages/RaftHarvestPage.tsx` | `HARVESTS/View` tại vùng. Ghi theo `canRecordHarvest`. | Xem luống và lô của chu kỳ, đánh dấu hoàn tất thu hoạch bè khi đủ điều kiện. | `GET /api/rafts/{raftId}/harvest-lots`, `POST /api/rafts/{raftId}/finish-harvest` | Lô thu hoạch hoặc Kế hoạch thu hoạch |
| Nhật ký theo bè | `/manage/rafts/:raftId/logs` | `src/features/farming/pages/CultivationLogsPage.tsx` | `CULTIVATION_LOGS/View` ở vùng, ghi theo quyền `Create`, sửa/xóa theo `canCorrect` | Đọc và ghi nhật ký theo ngày đi bè, xem ảnh và lịch sử. | `GET /api/rafts/{raftId}`, `GET /api/rafts/{raftId}/cultivation-logs`, `POST /api/rafts/{raftId}/cultivation-logs`, `PUT /api/cultivation-logs/{logId}`, `POST /api/cultivation-logs/{logId}/remove`, `GET /api/cultivation-logs/{logId}/history` | Cùng màn |
| Chọn chu kỳ để sửa truy xuất (mới, chưa commit) | `/manage/rafts/:raftId/trace-corrections` | `src/features/traceability/pages/RaftCorrectionsPage.tsx` | Nút chi tiết bè cần `PROVENANCE/Edit` trong vùng | Xem chu kỳ mở và đã đóng của bè. | `GET /api/rafts/{raftId}/trace-corrections` | Bản ghi của chu kỳ |
| Thả giống theo bè | `/manage/rafts/:raftId/seeding` | `src/features/farming/pages/SeedingPage.tsx` | Quyền `CULTIVATION_CYCLES` theo vùng, thao tác theo dữ liệu và kế hoạch ngày làm | Đọc luống và chu kỳ đang mở nếu có. Từ kế hoạch hợp lệ, phiên đầu có thể mở chu kỳ. | `GET /api/rafts/{raftId}/cultivation-cycles`, `GET /api/rafts/{raftId}/progress`, `GET /api/work-day-plans/{id}`, `POST /api/work-day-plans/{id}/lock` và các API thả giống chung bên dưới. | Lịch sử phiên, hoàn tất thả, hoặc kế hoạch ngày làm |
| Thêm giấy tờ | `/manage/licenses/new` | `src/features/farming/pages/LicenseFormPage.tsx` | Chủ HTX theo backend | Chọn vùng, loại giấy, ngày và tệp ảnh, lưu giấy mới. | `GET /api/zones/lookup`, `POST /api/zone-licenses` | Chi tiết giấy tờ |
| Chi tiết giấy tờ | `/manage/licenses/:id` | `src/features/farming/pages/LicenseDetailPage.tsx` | Chủ HTX theo backend | Xem thông tin, trạng thái và ảnh giấy. Màn báo nếu giấy đã được thay. | `GET /api/zone-licenses/{id}` | Vùng, sửa hoặc thay giấy nếu hiện nút |
| Sửa giấy tờ | `/manage/licenses/:id/edit` | `src/features/farming/pages/LicenseFormPage.tsx` | Chủ HTX theo backend | Sửa thông tin và tệp giấy hiện tại. | `GET /api/zones/lookup`, `GET /api/zone-licenses/{id}`, `PUT /api/zone-licenses/{id}` | Chi tiết giấy đã sửa |
| Thay giấy tờ | `/manage/licenses/:id/replace` | `src/features/farming/pages/LicenseFormPage.tsx` | Chủ HTX theo backend | Lập giấy thay giấy cũ. | `GET /api/zones/lookup`, `GET /api/zone-licenses/{id}`, `POST /api/zone-licenses/{id}/replace` | Chi tiết giấy thay thế |
| Chu kỳ nuôi | `/manage/cycles` | `src/features/farming/pages/CyclesPage.tsx` | Menu `cycles` và `seeding` cần `CULTIVATION_CYCLES`. API theo `View` của vùng. | Chọn vùng và bè, xem chu kỳ hiện tại/gần nhất. Query `for` chọn đích thả hoặc nhật ký. | `GET /api/zones/lookup`, `GET /api/zones/{zoneId}/cultivation-cycles` | Các chu kỳ của bè, Thả giống hoặc Nhật ký bè |
| Các chu kỳ của bè | `/manage/cycles/raft/:raftId` | `src/features/farming/pages/RaftCyclesPage.tsx` | `CULTIVATION_CYCLES/View` tại vùng. Nút bắt đầu theo `canStart`. | Xem lịch sử chu kỳ, mở form bắt đầu với loại hàu và kế hoạch. | `GET /api/rafts/{raftId}`, `GET /api/zones/{zoneId}/cultivation-cycles`, `GET /api/rafts/{raftId}/cultivation-cycles`, `GET /api/products`, `POST /api/rafts/{raftId}/cultivation-cycles` | Chi tiết chu kỳ |
| Chi tiết chu kỳ | `/manage/cycles/:cycleId` | `src/features/farming/pages/CyclePage.tsx` | `CULTIVATION_CYCLES/View` tại vùng. Nút sửa/hủy theo `canEdit`, `canCancel`. | Xem tổng kết, sửa kế hoạch, hủy chu kỳ bắt đầu nhầm, xem trước và đóng hoặc đóng sớm. | `GET /api/cultivation-cycles/{cycleId}`, `GET /api/cultivation-cycles/{cycleId}/summary`, `GET /api/cultivation-cycles/{cycleId}/history`, `GET /api/products`, `PUT /api/cultivation-cycles/{cycleId}`, `POST /api/cultivation-cycles/{cycleId}/cancel`, `GET /api/cultivation-cycles/{cycleId}/close/preview`, `POST /api/cultivation-cycles/{cycleId}/close` | Thả giống, nhật ký, luống, lịch sử, thu hoạch hoặc sửa truy xuất |
| Thả giống theo chu kỳ | `/manage/cycles/:cycleId/seeding` | `src/features/farming/pages/SeedingPage.tsx` | `CULTIVATION_CYCLES` theo vùng, thao tác theo cờ bản ghi và kế hoạch ngày làm | Xem phiên và tiến độ, ghi từ kế hoạch, sửa/xóa, đánh dấu thả xong. | `GET /api/work-day-plans/{id}`, `POST /api/work-day-plans/{id}/lock` và các API thả giống chung bên dưới. | Phiên thả tại chỗ hoặc kế hoạch ngày làm |
| Nhật ký theo chu kỳ | `/manage/cycles/:cycleId/logs` | `src/features/farming/pages/CultivationLogsPage.tsx` | API cần đọc nhật ký và đọc chu kỳ, màn dựa vào `cycle.canEdit` để hiện nút ghi | Xem, ghi trong chu kỳ, sửa/xóa khi cho phép, xem lịch sử. | `GET /api/cultivation-cycles/{cycleId}`, `GET /api/cultivation-cycles/{cycleId}/cultivation-logs`, `POST /api/cultivation-cycles/{cycleId}/cultivation-logs`, `PUT /api/cultivation-logs/{logId}`, `POST /api/cultivation-logs/{logId}/remove`, `GET /api/cultivation-logs/{logId}/history` | Cùng màn |
| Phiếu xuất hủy hàu (mới, chưa commit) | `/manage/disposals` | `src/features/farming/pages/OysterDisposalsPage.tsx` | `PRODUCT_DISPOSALS` theo vùng, nút lập cần `Create` | Tìm, lọc theo vùng, ngày và trạng thái. | `GET /api/product-disposals`, `GET /api/zones/lookup` | Lập hoặc mở phiếu |
| Lập phiếu xuất hủy (mới, chưa commit) | `/manage/disposals/new` | `src/features/farming/pages/OysterDisposalFormPage.tsx` | Chọn vùng có `PRODUCT_DISPOSALS/Create` | Chọn lô, nhập kg, lý do, lưu nháp hoặc hoàn thành. Có thể mở từ lô hoặc chép phiếu. | `GET /api/zones/lookup`, `GET /api/harvest-lots`, `GET /api/harvest-lots/{lotId}`, `GET /api/product-disposals/{id}` (khi chép), `POST /api/product-disposals` | Chi tiết phiếu |
| Chi tiết phiếu xuất hủy (mới, chưa commit) | `/manage/disposals/:id` | `src/features/farming/pages/OysterDisposalPage.tsx` | `PRODUCT_DISPOSALS/View`, thao tác `Edit/Delete/Create` theo vùng | Xem lô, số kg, hoàn thành phiếu tạm, xóa nháp hoặc hủy phiếu hoàn thành. Có nút Lịch sử sửa đổi. | `GET /api/product-disposals/{id}`, `POST /api/product-disposals/{id}/complete`, `POST /api/product-disposals/{id}/cancel`, `DELETE /api/product-disposals/{id}`, `GET /api/product-disposals/{id}/history` (không thấy ở BE) | Chi tiết lô, sửa, chép phiếu, hoặc danh sách |
| Sửa phiếu xuất hủy (mới, chưa commit) | `/manage/disposals/:id/edit` | `src/features/farming/pages/OysterDisposalFormPage.tsx` | `PRODUCT_DISPOSALS/Edit` tại vùng | Sửa phiếu và dòng lô, lưu theo trạng thái được phép. | `GET /api/zones/lookup`, `GET /api/product-disposals/{id}`, `GET /api/harvest-lots`, `GET /api/harvest-lots/{lotId}`, `PUT /api/product-disposals/{id}` | Chi tiết phiếu |
| Nhật ký nuôi (mới, chưa commit) | `/manage/cultivation-logs` | `src/features/farming/pages/CultivationLogListPage.tsx` | Menu `cultivationLog` cần `CULTIVATION_LOGS`, xem theo vùng, nút ghi cần `Create` | Tìm nhật ký, lọc ngày/vùng. Mở bè hoặc chọn bè để ghi. | `GET /api/cultivation-logs`, `GET /api/zones/lookup` | Nhật ký theo bè hoặc chọn bè qua Chu kỳ |
| Ươm giống (mới, chưa commit) | `/manage/nursery` | `src/features/farming/pages/NurseryPage.tsx` | `CULTIVATION_CYCLES` theo vùng, nút bắt đầu cần `Create` | Lọc và xem danh sách đợt ươm. | `GET /api/nursery-batches`, `GET /api/zones/lookup` | Bắt đầu ươm hoặc chi tiết |
| Bắt đầu ươm (mới, chưa commit) | `/manage/nursery/new` | `src/features/farming/pages/NurseryStartPage.tsx` | Ghi cần `CULTIVATION_CYCLES/Create` và kế hoạch phù hợp. Nút lập kế hoạch cần `WORK_ASSIGNMENTS/Create`. | Chọn kế hoạch Ươm, lô giống và số lượng, nhập ghi chú hoặc ảnh theo form. | `GET /api/work-day-plans`, `GET /api/work-day-plans/{id}`, `POST /api/work-day-plans/{id}/lock`, `GET /api/nursery-batches/seed-lots`, `POST /api/zones/{zoneId}/nursery-batches` | Chi tiết đợt ươm hoặc kế hoạch ngày làm |
| Chi tiết đợt ươm (mới, chưa commit) | `/manage/nursery/:id` | `src/features/farming/pages/NurseryBatchPage.tsx` | `CULTIVATION_CYCLES/View` tại vùng. Nút theo cờ bản ghi hoặc quyền lập kế hoạch. | Xem số đã ươm, sống, đã dùng, còn lại. Sửa số sống, đóng, hủy hoặc tìm kế hoạch hoàn tất/thả. | `GET /api/nursery-batches/{batchId}`, `GET /api/work-day-plans`, `POST /api/nursery-batches/{batchId}/survivors`, `POST /api/nursery-batches/{batchId}/close`, `POST /api/nursery-batches/{batchId}/cancel`, `GET /api/nursery-batches/{batchId}/history` | Sửa, kế hoạch ngày làm hoặc phiên thả đã dùng giống |
| Sửa đợt ươm (mới, chưa commit) | `/manage/nursery/:id/edit` | `src/features/farming/pages/NurseryEditPage.tsx` | Có `canEdit` trên bản ghi tại vùng | Sửa thông tin đợt ươm, ảnh và lý do. | `GET /api/nursery-batches/{batchId}`, `PUT /api/nursery-batches/{batchId}` | Chi tiết đợt ươm |
| Hoàn tất ươm (mới, chưa commit) | `/manage/nursery/:id/complete` | `src/features/farming/pages/NurseryCompletePage.tsx` | Có `canComplete` và kế hoạch phù hợp | Nhập số sống và ngày hoàn tất, thêm ảnh nếu cần. Xử lý chốt người hoặc xác nhận khi còn giờ công mở. | `GET /api/nursery-batches/{batchId}`, `GET /api/work-day-plans/{id}`, `POST /api/work-day-plans/{id}/lock`, `POST /api/nursery-batches/{batchId}/complete` | Chi tiết đợt sẵn giống |
| Vật tư đã dùng | `/manage/material-usages` | `src/features/farming/pages/MaterialUsagesPage.tsx` | `materialUsage` cần `CULTIVATION_CYCLES`, đọc theo vùng | Chọn vùng rồi chọn bè. | `GET /api/zones/lookup`, `GET /api/zones/{zoneId}/cultivation-cycles` | Vật tư của bè |
| Chi tiết bản ghi vật tư | `/manage/material-usages/:id` | `src/features/farming/pages/MaterialUsageDetailPage.tsx` | `CULTIVATION_CYCLES/View` trong vùng, sửa/xóa theo `canEdit` | Xem, sửa ngày, bè, vật tư, lượng và lý do, hoặc xóa bản ghi nhầm. | `GET /api/material-usages/{usageId}`, `GET /api/material-usages/{usageId}/history`, `GET /api/farming-input-items`, `GET /api/rafts/{raftId}`, `GET /api/zones/{zoneId}/rafts`, `GET /api/rafts/{raftId}/cultivation-cycles`, `PUT /api/material-usages/{usageId}`, `POST /api/material-usages/{usageId}/remove` | Vật tư của bè hoặc chi tiết chu kỳ |
| Vật tư đã dùng của bè | `/manage/rafts/:raftId/material-usages` | `src/features/farming/pages/RaftMaterialUsagesPage.tsx` | `CULTIVATION_CYCLES/View` tại vùng, ghi theo `canRecord` | Xem theo chu kỳ và lần sửa bè, ghi một lần dùng nhiều vật tư. | `GET /api/rafts/{raftId}/material-usages`, `GET /api/rafts/{raftId}/cultivation-cycles`, `GET /api/farming-input-items`, `POST /api/rafts/{raftId}/material-usages` | Chi tiết bản ghi |
| Cài đặt lô hàu | `/manage/harvest-settings` | `src/features/farming/pages/HarvestSettingsPage.tsx` | Chủ HTX theo menu và backend | Sửa kg ước tính mỗi lồng và số ngày tự đóng, xem trước lô bị ảnh hưởng. | `GET /api/harvest-settings`, `GET /api/harvest-settings/auto-close-preview`, `PUT /api/harvest-settings` | Cùng màn |
| Chỉ số nước | `/manage/water` | `src/features/farming/pages/WaterPage.tsx` | Menu `water` cần `WATER_MEASUREMENTS`. API đọc cần `View`, đọc ảnh và ghi cần `Create` theo vùng. | Chọn vùng, xem ngưỡng, cảnh báo, lịch sử và biểu đồ. Chụp/chọn ảnh rồi xác nhận số đo. | `GET /api/zones/lookup`, `GET /api/water-measurements/zones`, `GET /api/zones/{zoneId}/water-thresholds`, `GET /api/zones/{zoneId}/water-measurements`, `GET /api/zones/{zoneId}/water-measurements/chart`, `GET /api/zones/{zoneId}/rafts`, `POST /api/zones/{zoneId}/water-measurements/recognize`, `POST /api/zones/{zoneId}/water-measurements` | Chi tiết số đo |
| Bản ghi có thể sửa truy xuất (mới, chưa commit) | `/manage/cycles/:cycleId/trace-corrections` | `src/features/traceability/pages/CycleCorrectionsPage.tsx` | Quyền sửa truy xuất trong vùng theo backend | Xem phiên thả, nhật ký và lô thu, loại nào sửa được. | `GET /api/cultivation-cycles/{cycleId}/trace-corrections` | Form sửa một bản ghi |
| Sửa một bản ghi truy xuất (mới, chưa commit) | `/manage/cycles/:cycleId/trace-corrections/:kind/:recordId` | `src/features/traceability/pages/TraceCorrectionPage.tsx` | Quyền sửa truy xuất, bản ghi có cờ cho phép | Sửa dữ liệu phiên thả, nhật ký hoặc lô thu. Xem trước, nhập lý do, xác nhận nếu cần Chủ HTX đồng ý. | `GET /api/cultivation-cycles/{cycleId}/trace-corrections`, `GET /api/rafts/{raftId}`, `GET /api/rafts/{raftId}/seed-lots`, `GET /api/harvest-lots/{lotId}`. API xem trước và lưu theo loại ở dưới bảng. | Danh sách bản ghi |
| Tìm lô truy vết | `/manage/lot-trace` | `src/features/traceability/pages/LotTraceSearchPage.tsx` | Chủ HTX hoặc `LOT_TRACING`, kết quả theo vùng | Tìm ngược theo mã lô/hóa đơn, hoặc tìm xuôi từ mã lô giống. | `GET /api/harvest-lots/trace-search`, `GET /api/harvest-lots/trace-by-seed-lot` | Chi tiết truy vết lô |
| Truy vết lô | `/manage/lot-trace/:lotId` | `src/features/traceability/pages/LotTracePage.tsx` | `LOT_TRACING/View` theo vùng, nút công bố/thu hồi/sửa theo cờ backend | Xem nguồn giống, bè, chu kỳ, ghi nhận và các hóa đơn liên quan. Kiểm tra điều kiện công bố, thu hồi và xem kết quả thông báo. | `GET /api/harvest-lots/{lotId}/trace`, `GET /api/rafts/{raftId}`, `GET /api/harvest-lots/{lotId}/publish-check`, `POST /api/harvest-lots/{lotId}/publish`, `GET /api/harvest-lots/{lotId}/withdraw-preview`, `POST /api/harvest-lots/{lotId}/withdraw`, `GET /api/harvest-lots/{lotId}/withdrawal-notices` | Sửa truy xuất, phiếu nhập/hóa đơn nếu có quyền, hoặc ở lại |
| Chi tiết số đo nước | `/manage/water/:id` | `src/features/farming/pages/WaterDetailPage.tsx` | `WATER_MEASUREMENTS/View` tại vùng. Hủy cần `Edit` và số đo đang hiệu lực. | Xem ảnh, số đo, ngưỡng và cảnh báo, hủy bản ghi sai có lý do. | `GET /api/water-measurements/{id}`, `POST /api/water-measurements/{id}/void` | Cùng màn |
| Lô giống (mới, chưa commit) | `/manage/seed-lots` | `src/features/farming/pages/SeedLotsPage.tsx` | `PURCHASE_RECEIPTS/View` theo API | Lọc ngày, vùng và trạng thái tồn, tìm lô. | `GET /api/seed-lots`, `GET /api/zones/lookup` | Chi tiết lô giống |
| Chi tiết lô giống (mới, chưa commit) | `/manage/seed-lots/:id` | `src/features/farming/pages/SeedLotPage.tsx` | `PURCHASE_RECEIPTS/View`. Lối sang ươm, chu kỳ và lô thu có kiểm quyền tương ứng. | Xem nguồn, tồn, các lần ươm/thả và lô thu liên quan. | `GET /api/seed-lots/{lineId}` | Bắt đầu ươm, chu kỳ, lô thu hoặc sự kiện liên quan |
| Lô thu hoạch (mới, chưa commit) | `/manage/harvest-lots` | `src/features/farming/pages/HarvestLotsPage.tsx` | `HARVESTS/View` theo vùng | Lọc, tìm lô, xem trạng thái và khối lượng. | `GET /api/harvest-lots`, `GET /api/zones/lookup` | Chi tiết lô |
| Chi tiết lô thu hoạch (mới, chưa commit) | `/manage/harvest-lots/:id` | `src/features/farming/pages/HarvestLotPage.tsx` | `HARVESTS/View` tại vùng, thao tác theo cờ lô, trạng thái và quyền | Xem luống, số lượng, kg, biến động và lịch sử. Đóng, mở lại hoặc xóa khi cho phép. | `GET /api/harvest-lots/{lotId}`, `GET /api/harvest-lots/{lotId}/movements`, `GET /api/harvest-lots/{lotId}/history`, `POST /api/harvest-lots/{lotId}/close`, `POST /api/harvest-lots/{lotId}/reopen`, `POST /api/harvest-lots/{lotId}/remove` | Sửa lô, xuất hủy, truy vết hoặc màn bán hàng theo quyền |
| Sửa lô thu hoạch (mới, chưa commit) | `/manage/harvest-lots/:id/edit` | `src/features/farming/pages/HarvestLotEditPage.tsx` | `canCorrect` từ backend tại vùng | Sửa luống, ghi nhận thu, lượng hoặc ảnh theo khả năng của lô, ghi lý do. | `GET /api/harvest-lots/{lotId}`, `GET /api/rafts/{raftId}/harvest-lots`, `PUT /api/harvest-lots/{lotId}` | Chi tiết lô |
| Kế hoạch thu hoạch | `/manage/harvest-plans` | `src/features/farming/pages/HarvestPlansPage.tsx` | Menu `harvestPlans` cần `HARVEST_PLANS`. Danh sách đang thực hiện cần `HARVESTS/View`. Chủ HTX thấy thêm nháp. | Xem kế hoạch theo bè, trạng thái và tiến độ. | `GET /api/harvest-plans/assigned`, `GET /api/harvest-plans` | Chi tiết kế hoạch |
| Lập kế hoạch thu hoạch | `/manage/harvest-plans/new` | `src/features/farming/pages/HarvestPlanNewPage.tsx` | Màn chỉ cho Chủ HTX | Chọn bè, ngày giờ, người phụ trách và nhu cầu lồng, tạo kế hoạch nháp. | `GET /api/harvest-plans`, `GET /api/harvest-plans/{id}`, `GET /api/harvest-plans/eligible-rafts`, `GET /api/harvest-plans/order-draft/{orderId}`, `GET /api/sales-orders`, `GET /api/work-day-plans/responsibles`, `POST /api/harvest-plans` | Chi tiết kế hoạch hoặc gắn nhu cầu vào kế hoạch đang mở |
| Chi tiết kế hoạch thu hoạch | `/manage/harvest-plans/:id` | `src/features/farming/pages/HarvestPlanPage.tsx` | `HARVEST_PLANS/View` tại vùng, thao tác theo `allowedActions` và `line.canHarvest` | Xem bè và kế hoạch ngày làm, chốt, hủy, đánh dấu luống không thu hoặc đưa lại vào kế hoạch. | `GET /api/harvest-plans/{id}`, `GET /api/harvest-plans/order-draft/{orderId}` (tổng nhu cầu), `POST /api/harvest-plans/{id}/confirm`, `POST /api/harvest-plans/{id}/cancel`, `POST /api/harvest-plans/{id}/lines/{lineId}/skip-lanes`, `POST /api/harvest-plans/{id}/lines/{lineId}/unskip-lanes` | Kế hoạch ngày làm, ghi nhận thu, sửa hoặc gắn nhu cầu |
| Sửa kế hoạch thu hoạch (mới, chưa commit) | `/manage/harvest-plans/:id/edit` | `src/features/farming/pages/HarvestPlanEditPage.tsx` | Nút từ chi tiết cần Chủ HTX và `Edit`. Form kiểm `allowedActions.Edit`. | Sửa lịch, ghi chú, nhu cầu và dòng bè trong giới hạn trạng thái. | `GET /api/harvest-plans/{id}`, `GET /api/harvest-plans/eligible-rafts`, `GET /api/harvest-plans/order-draft/{orderId}`, `GET /api/harvest-plans`, `GET /api/sales-orders`, `GET /api/work-day-plans/responsibles`, `PUT /api/harvest-plans/{id}` | Chi tiết kế hoạch |
| Gắn nhu cầu vào kế hoạch | `/manage/harvest-plans/:id/orders` | `src/features/farming/pages/HarvestPlanOrdersPage.tsx` | Màn chỉ cho Chủ HTX | Đối chiếu nhu cầu lồng với bè trong kế hoạch, thêm bè còn thiếu nếu cần và lưu kế hoạch. | `GET /api/harvest-plans/{id}`, `GET /api/harvest-plans/eligible-rafts`, `GET /api/harvest-plans/order-draft/{orderId}`, `GET /api/harvest-plans`, `GET /api/sales-orders`, `GET /api/work-day-plans/responsibles`, `PUT /api/harvest-plans/{id}` | Kế hoạch hiện tại hoặc lập kế hoạch khác |
| Ghi nhận thu một bè | `/manage/harvest-plans/:id/lines/:lineId` | `src/features/farming/pages/HarvestRecordPage.tsx` | Kế hoạch đọc được, dòng đang mở và `canHarvest`, có hành động `Harvest` | Chọn luống, nhập phần trăm thu, số lồng, đội làm và ảnh. Lưu thành lô. | `GET /api/harvest-plans/{id}`, `GET /api/rafts/{raftId}/harvest-lots`, `GET /api/rafts/{raftId}/crew-suggestions`, `GET /api/work-day-plans/{id}`, `POST /api/work-day-plans/{id}/lock`, `POST /api/rafts/{raftId}/harvest-lots` | Kết quả ghi lô, quay lại kế hoạch hoặc sang Cân tại cảng |

API dùng chung trên hai màn thả giống:

- Đọc và ghi phiên: `GET /api/cultivation-cycles/{cycleId}`, `GET /api/cultivation-cycles/{cycleId}/seeding-records`, `GET /api/rafts/{raftId}/seed-lots`, `POST /api/rafts/{raftId}/seeding-records`, `PUT /api/seeding-records/{recordId}`, `POST /api/seeding-records/{recordId}/remove`, `GET /api/seeding-records/{recordId}/history`.
- Đánh dấu thả xong: `GET /api/cultivation-cycles/{cycleId}/seeding-complete/preview`, `POST /api/cultivation-cycles/{cycleId}/seeding-complete`.

API của form sửa truy xuất theo loại bản ghi:

- Phiên thả: `POST /api/seeding-records/{recordId}/trace-correction/preview`, `PUT /api/seeding-records/{recordId}/trace-correction`.
- Nhật ký: `GET /api/cultivation-logs/{logId}/trace-correction/preview`, `PUT /api/cultivation-logs/{logId}/trace-correction`.
- Lô thu: `POST /api/harvest-lots/{lotId}/trace-correction/preview`, `PUT /api/harvest-lots/{lotId}/trace-correction`.

## Luồng

### 1. Vòng đời từ lô giống đến lô thu hoạch

**Tác nhân:** Chủ HTX, Quản lý vùng hoặc người được giao việc và có quyền trên vùng. **Điểm vào:** Lô giống, Ươm giống, Chu kỳ nuôi hoặc Kế hoạch ngày làm.

1. Lô giống → `GET /api/seed-lots` và `GET /api/seed-lots/{lineId}` → xem nguồn phiếu nhập, lượng đã dùng và lượng còn. Có thể chọn kế hoạch Ươm để dùng lô trong kho, hoặc dùng lô ở phiên thả khi kế hoạch và bè cho phép.
2. Bắt đầu ươm → chọn kế hoạch và giống → `POST /api/zones/{zoneId}/nursery-batches` → đang ươm. Hoàn tất ươm → ghi số con sống → `POST /api/nursery-batches/{batchId}/complete` → sẵn giống để thả. Đợt ươm có thể sửa, hủy hoặc đóng tùy cờ. Đóng khi còn giống ghi nhận hao hụt theo số còn lại.
3. Chọn bè → bắt đầu chu kỳ thủ công bằng `POST /api/rafts/{raftId}/cultivation-cycles`. Khi bè chưa có chu kỳ, phiên thả từ kế hoạch có đợt ươm nguồn cũng có thể mở chu kỳ. Thả theo bè và luống → `POST /api/rafts/{raftId}/seeding-records` → phiên và tiến độ được cập nhật. Xem trước và đánh dấu thả xong khi đủ điều kiện.
4. Trong kỳ nuôi, người có quyền ghi nhật ký đi bè, số đo nước và vật tư đã dùng để sửa bè. Mỗi loại lưu riêng và có lối xem lại. Lỗi quyền, kế hoạch chưa chốt hoặc trạng thái bản ghi giữ người dùng tại bước đang làm.
5. Kế hoạch thu hoạch → chia dòng theo bè, bố trí người và chốt → ghi nhận thu từng bè bằng `POST /api/rafts/{raftId}/harvest-lots` → lô thu hoạch. Có thể đánh dấu hoàn tất các luống còn lại nếu đủ điều kiện. Chu kỳ đóng sau khi xem trước và đánh giá, hoặc xác nhận đóng sớm theo yêu cầu backend. Nguồn: `src/features/farming/pages/SeedLotPage.tsx`, `src/features/farming/pages/NurseryBatchPage.tsx`, `src/features/farming/pages/SeedingPage.tsx`, `src/features/farming/pages/CyclePage.tsx`, `src/features/farming/pages/HarvestPlanPage.tsx`, `src/features/farming/pages/HarvestRecordPage.tsx`.

```mermaid
flowchart TD
    A[Lô giống từ phiếu nhập] -->|Đưa vào ươm| B[Đợt đang ươm]
    A -->|Thả từ lô trong kho khi được phép| F[Thả giống xuống bè và luống]
    B -->|Ghi số sống| C[Đợt ươm sẵn giống]
    B -->|Hủy khi được phép| X[Đợt ươm đã hủy]
    C --> F
    D[Bắt đầu chu kỳ thủ công] --> E[Chu kỳ mở]
    E --> F
    F -->|Phiên đầu từ đợt ươm nguồn| E
    F -->|Cập nhật tiến độ và xác nhận| G[Thả giống xong]
    E --> I[Nhật ký, số đo nước và vật tư]
    G --> H[Kế hoạch thu hoạch theo bè]
    H -->|Ghi thu từng bè| J[Lô thu hoạch]
    J --> K[Hoàn tất các luống còn lại khi cần]
    K --> L[Đánh giá và đóng chu kỳ]
    E -->|Đóng sớm khi được phép| L
```

### 2. Vùng, ranh giới từ ảnh, bè, luống và giấy tờ

**Tác nhân:** Chủ HTX, người có quyền xem bè hoặc sửa luống. **Điểm vào:** Vùng nuôi hoặc một bè.

1. Danh sách vùng → tạo hoặc sửa → `POST /api/zones` hoặc `PUT /api/zones/{zoneId}` → chi tiết vùng. Khi tạo mới từ ảnh, app gửi ảnh lên API quét không có mã vùng, đọc trạng thái theo `scanId`, cho chọn vùng và đối chiếu tọa độ trước khi lưu. Nếu đã tạo vùng nhưng lưu ranh giới lỗi, form cho thử lại bước ranh giới hoặc để sau.
2. Ranh giới vùng đã có → chụp sơ đồ → `POST /api/zones/{zoneId}/boundary-scans` → hỏi kết quả → so lại điểm và bản đồ. Nếu có cảnh báo hoặc bè đang dùng nằm ngoài đường bao, app hỏi xác nhận. Lưu qua `PUT /api/zones/{zoneId}/boundary` → về vùng. Ảnh lỗi có thể chụp lại hoặc sửa tọa độ trên form.
3. Thêm hoặc sửa bè → nhập tay, đọc ảnh phiếu bè hoặc chọn vị trí. Kiểm tra tọa độ so với ranh giới, xác nhận nếu ngoài vùng → `POST /api/zones/{zoneId}/rafts` hoặc `PUT /api/rafts/{raftId}` → hồ sơ bè. Chủ HTX đổi ảnh hoặc trạng thái dùng tại chi tiết.
4. Chi tiết bè → Các luống → đọc tiến độ và lịch sử luống. Báo hỏng/ngừng dùng, sửa/dùng lại hoặc chỉnh phần trăm → gọi API theo hành động → tải lại trạng thái. Sửa/dùng lại có thể ghi vật tư và trừ kho. Ngừng luống có giống cần xác nhận mất giống.
5. Chi tiết vùng → Thêm giấy tờ hoặc mở giấy cũ → nhập loại, mốc ngày và ảnh → tạo, sửa hoặc thay giấy. Thành công mở giấy đã lưu. Lỗi đọc ảnh, lưu, quyền hoặc vị trí giữ form hiện tại. Nguồn: `src/features/farming/pages/ZoneFormPage.tsx`, `src/features/farming/pages/ZoneBoundaryPage.tsx`, `src/features/farming/pages/RaftFormPage.tsx`, `src/features/farming/pages/LanePage.tsx`, `src/features/farming/services/laneService.ts`, `src/features/farming/pages/LicenseFormPage.tsx`.

```mermaid
flowchart TD
    A[Vùng nuôi] -->|Thêm hoặc sửa| B[Form vùng]
    B -->|Có ảnh sơ đồ| C[Đọc, đối chiếu và sửa điểm góc]
    B -->|Nhập tay| D[Lưu thông tin vùng]
    C --> D
    D -->|Lỗi lưu ranh giới sau khi tạo| E[Thử lưu lại đường bao hoặc để sau]
    A -->|Ranh giới của vùng đã có| C
    A -->|Xem hoặc thêm bè| F[Hồ sơ bè và vị trí trên bản đồ]
    F --> G[Luống, sự cố và tiến độ]
    A -->|Giấy tờ| H[Thêm, sửa hoặc thay giấy]
```

### 3. Ươm giống, thả giống và quản lý chu kỳ

**Tác nhân:** người phụ trách kế hoạch, người có quyền nuôi trồng, Chủ HTX khi cần đồng ý hoặc xử lý giờ công còn mở. **Điểm vào:** đợt ươm, chi tiết chu kỳ hoặc kế hoạch ngày làm.

1. Ươm giống → chọn kế hoạch Bắt đầu ươm → tải lô giống còn kho của vùng → ghi đợt ươm. Nếu thiếu kế hoạch, mở Hôm nay để chọn hoặc lập. Khi kế hoạch chưa chốt, màn yêu cầu chốt người theo quyền trước khi lưu. Tại chi tiết đợt, chọn kế hoạch Hoàn tất ươm rồi ghi số sống. Nếu còn người chưa ra ca, màn yêu cầu chấm công ra hoặc Chủ HTX xác nhận với lý do khi được phép. Thành công cho phép dùng phần sống còn lại để thả.
2. Các chu kỳ của bè → chọn loại hàu, ngày bắt đầu, dự kiến và ảnh tùy chọn → `POST /api/rafts/{raftId}/cultivation-cycles` → chu kỳ mở. Chi tiết → `PUT /api/cultivation-cycles/{cycleId}` để sửa kế hoạch. Đổi loại hàu phụ thuộc `canChangeProduct`. Hủy chu kỳ nhầm bằng `POST /api/cultivation-cycles/{cycleId}/cancel` khi cờ cho phép và chưa có bản ghi ràng buộc.
3. Kế hoạch Thả giống → xem luống có thể thả, chọn giống theo nguồn của kế hoạch. Nếu có đợt ươm nguồn, form dùng giống đó. Chọn phần trăm thả và thông tin phiên → `POST /api/rafts/{raftId}/seeding-records` → cập nhật luống. Từ lịch sử có thể sửa hoặc xóa phiên có lý do. Khi đủ điều kiện, xem trước bằng `GET /api/cultivation-cycles/{cycleId}/seeding-complete/preview` rồi xác nhận thả xong. Máy chủ có thể yêu cầu xác nhận luống trống hoặc lý do về người chưa ra ca.
4. Chi tiết chu kỳ → `GET /api/cultivation-cycles/{cycleId}/close/preview` → xem tổng kết và dấu đóng sớm → nhập đánh giá, xác nhận Chủ HTX đồng ý nếu được yêu cầu → `POST /api/cultivation-cycles/{cycleId}/close` → đã đóng. Bản ghi phát sinh sau đóng đi theo quyền và quy trình sửa tương ứng. Lỗi dữ liệu, kế hoạch, quyền hoặc phiên bản giữ bước đang làm. Nguồn: `src/features/farming/pages/NurseryStartPage.tsx`, `src/features/farming/pages/NurseryCompletePage.tsx`, `src/features/farming/pages/RaftCyclesPage.tsx`, `src/features/farming/pages/SeedingPage.tsx`, `src/features/farming/pages/CyclePage.tsx`.

```mermaid
flowchart TD
    A[Kế hoạch Ươm hoặc Thả] --> B{Đủ điều kiện ghi?}
    B -->|Chưa chốt| C[Chốt người hoặc nhờ người phụ trách]
    C --> B
    B -->|Đủ, việc ươm| D[Bắt đầu hoặc hoàn tất đợt ươm]
    B -->|Đủ, việc thả| E[Ghi phiên vào luống]
    D -->|Sẵn giống| E
    E --> F[Chu kỳ nuôi đang mở]
    F -->|Sửa khi được phép| F
    F -->|Bắt đầu nhầm và được phép hủy| X[Hủy chu kỳ]
    F -->|Đóng| G[Xem tổng kết và nhập đánh giá]
    G -->|Đóng sớm cần đồng ý| H[Xác nhận Chủ HTX đã đồng ý]
    G -->|Đủ điều kiện| I[Chu kỳ đã đóng]
    H --> I
```

### 4. Nhật ký, nước và vật tư trong thời gian nuôi

**Tác nhân:** người có quyền nhật ký, nước hoặc vật tư trong vùng, Chủ HTX khi sửa ngưỡng. **Điểm vào:** khu Vùng nuôi, chi tiết vùng hoặc hồ sơ bè.

1. Nhật ký → tìm theo vùng/ngày hoặc mở trực tiếp từ bè → ghi ngày đi bè, ghi chú và ảnh → `POST /api/rafts/{raftId}/cultivation-logs` hoặc `POST /api/cultivation-cycles/{cycleId}/cultivation-logs` → tải lại. Khi có cờ sửa, nhập lý do rồi gửi `PUT /api/cultivation-logs/{logId}` hoặc thao tác xóa.
2. Chỉ số nước → chọn vùng, xem biểu đồ và ngưỡng → chụp hoặc chọn ảnh, khoanh màn hình máy đo → `POST /api/zones/{zoneId}/water-measurements/recognize`. Đọc lại, chỉnh và xác nhận số đo → `POST /api/zones/{zoneId}/water-measurements` → chi tiết. Nếu nhận dạng lỗi, làm lại bước ảnh hoặc đọc. Chi tiết có thể hủy bản ghi sai bằng `POST /api/water-measurements/{id}/void`. Chủ HTX thay ngưỡng ở Chi tiết vùng.
3. Vật tư đã dùng → chọn bè → thêm ngày sửa, lý do và lượng từng vật tư → `POST /api/rafts/{raftId}/material-usages` → danh sách theo chu kỳ. Sửa hoặc xóa có lý do, chi tiết lưu `rowVersion`. Ngày thuộc chu kỳ đã đóng bị chặn. Lỗi tải hoặc lưu hiện ở nhánh tương ứng. Nguồn: `src/features/farming/pages/CultivationLogsPage.tsx`, `src/features/farming/pages/WaterPage.tsx`, `src/features/farming/pages/WaterDetailPage.tsx`, `src/features/farming/pages/ZoneDetailPage.tsx`, `src/features/farming/pages/RaftMaterialUsagesPage.tsx`, `src/features/farming/pages/MaterialUsageDetailPage.tsx`.

```mermaid
flowchart TD
    A[Vùng, bè hoặc chu kỳ] --> B[Nhật ký đi bè]
    A --> C[Chỉ số nước]
    A --> D[Vật tư sửa bè]
    B -->|Ghi hoặc sửa có lý do| E[Nhật ký cập nhật]
    C --> F[Đọc ảnh máy đo]
    F -->|Lỗi đọc| C
    F -->|Xác nhận số đo| G[Chi tiết lần đo]
    D -->|Ngày nằm trong chu kỳ đã đóng| H[Báo không ghi được]
    D -->|Dữ liệu hợp lệ| I[Danh sách vật tư cập nhật]
```

### 5. Kế hoạch thu hoạch theo bè, ghi lô và hoàn tất thu

**Tác nhân:** Chủ HTX, người phụ trách kế hoạch ngày làm, người có quyền thu trên vùng. **Điểm vào:** Kế hoạch thu hoạch hoặc lối vào lập kế hoạch từ nhu cầu bán.

1. Chủ HTX mở form lập → chọn giờ, bè đủ điều kiện, người phụ trách và số người → `POST /api/harvest-plans` → kế hoạch nháp và kế hoạch ngày làm tương ứng. Form sửa/gắn nhu cầu dùng `PUT /api/harvest-plans/{id}`. Màn gắn nhu cầu đối chiếu số lồng theo bè, phần đơn hàng để đợt 3.
2. Chi tiết → mở kế hoạch ngày làm nếu cần bố trí người → Chốt kế hoạch → `POST /api/harvest-plans/{id}/confirm` → kế hoạch được giao. Thiếu người thì có câu hỏi xác nhận. Nếu có quyền và còn điều kiện, gửi hủy kế hoạch có lý do.
3. Chọn một dòng bè đang mở. Có thể báo luống không thu kèm lý do hoặc đưa luống trở lại. Ghi nhận thu → chọn luống, phần trăm, số lồng và đội làm → `POST /api/rafts/{raftId}/harvest-lots` kèm `harvestPlanLineId` → tạo lô. Nếu kế hoạch nhân công chưa chốt, xử lý chốt trước khi lưu. Khi xử lý xong các bè, backend tự hoàn thành kế hoạch.
4. Từ Thu hoạch của bè, xem lô và các luống đang thu. Khi đã ghi lô và đủ điều kiện, xác nhận hoàn tất các luống còn lại bằng `POST /api/rafts/{raftId}/finish-harvest`. Chi tiết lô cho sửa hoặc xem lịch sử theo cờ. Đóng, mở lại hoặc xóa lô có điều kiện và lý do theo form. Cài đặt lô hàu cho Chủ HTX xem trước tác động rồi lưu kg mỗi lồng và số ngày tự đóng. Lỗi tồn, quyền, công việc hoặc thay đổi của bản ghi hiện theo bước đang làm. Nguồn: `src/features/farming/pages/HarvestPlanNewPage.tsx`, `src/features/farming/pages/HarvestPlanPage.tsx`, `src/features/farming/pages/HarvestRecordPage.tsx`, `src/features/farming/pages/RaftHarvestPage.tsx`, `src/features/farming/pages/HarvestLotPage.tsx`, `src/features/farming/pages/HarvestSettingsPage.tsx`.

```mermaid
flowchart TD
    A[Chủ HTX lập kế hoạch theo bè] --> B[Nháp và kế hoạch ngày làm]
    B -->|Điều chỉnh| B
    B -->|Chốt, xác nhận thiếu người nếu cần| C[Đã giao]
    B -->|Hủy khi cho phép| X[Đã hủy]
    C --> D[Người phụ trách mở dòng bè]
    D -->|Báo không thu hoặc đưa lại| D
    D -->|Ghi thu theo luống| E[Lô thu hoạch]
    E -->|Còn luống thu dở| F[Hoàn tất luống của bè khi đủ điều kiện]
    C -->|Mọi dòng đã xử lý| G[Kế hoạch tự hoàn thành]
    E --> H[Xem lô, sửa, đóng hoặc truy vết]
```

### 6. Xuất hủy hàu

**Tác nhân:** người có quyền `PRODUCT_DISPOSALS` tương ứng tại vùng. **Điểm vào:** Xuất hủy hàu hoặc nút Xuất hủy trong lô đủ điều kiện.

1. Lập phiếu → chọn vùng hoặc dùng lô đã mở → chọn một hay nhiều lô, nhập kg và lý do → `POST /api/product-disposals` → phiếu tạm hoặc hoàn thành. Phiếu hoàn thành trừ kg khỏi lô. Sửa phiếu qua `PUT /api/product-disposals/{id}`, app tải lại dữ liệu lô để kiểm số lượng.
2. Phiếu tạm → `POST /api/product-disposals/{id}/complete` để hoàn thành, hoặc `DELETE /api/product-disposals/{id}` để xóa. Phiếu hoàn thành → nhập lý do → `POST /api/product-disposals/{id}/cancel` → đã hủy và trả kg về lô. Lỗi quyền, lượng và trạng thái hiện tại màn. Nguồn: `src/features/farming/pages/OysterDisposalFormPage.tsx`, `src/features/farming/pages/OysterDisposalPage.tsx`, `src/features/farming/services/oysterDisposalService.ts`.

```mermaid
flowchart TD
    A[Chọn lô, kg và lý do] -->|Lưu tạm| B[Phiếu tạm]
    A -->|Hoàn thành ngay| C[Đã hoàn thành và trừ kg]
    B -->|Hoàn thành| C
    B -->|Xóa| D[Về danh sách]
    C -->|Hủy có lý do| E[Đã hủy và trả kg về lô]
```

### 7. Sửa truy xuất

**Tác nhân:** người có quyền sửa truy xuất trong vùng, Chủ HTX khi cần đồng ý. **Điểm vào:** chi tiết bè, chi tiết chu kỳ hoặc chi tiết truy vết lô.

1. Từ bè chọn chu kỳ → `GET /api/cultivation-cycles/{cycleId}/trace-corrections` → xem phiên thả, nhật ký và lô có thể sửa. Mở đúng bản ghi theo loại.
2. Sửa số liệu, ngày, nội dung hoặc ảnh theo form. Nhập lý do → gọi API `trace-correction/preview` tương ứng → màn liệt kê thay đổi hoặc điều kiện không cho sửa. Nếu cần Chủ HTX đồng ý, nút xác nhận gửi cờ phê duyệt theo xem trước.
3. Lưu qua `PUT …/trace-correction` → báo đã sửa và về danh sách bản ghi. Lỗi thiếu dữ liệu, xem trước không có thay đổi hoặc bản ghi không còn sửa được giữ người dùng ở màn. Nguồn: `src/features/traceability/pages/CycleCorrectionsPage.tsx`, `src/features/traceability/pages/TraceCorrectionPage.tsx`, `src/features/traceability/components/CorrectionFlow/CorrectionFlow.tsx`, `src/features/traceability/services/traceCorrectionService.ts`.

```mermaid
flowchart TD
    A[Chọn bè và chu kỳ] --> B{Chọn bản ghi sửa được}
    B -->|Phiên thả| C[Sửa dữ liệu thả]
    B -->|Nhật ký| D[Sửa nội dung hoặc ảnh]
    B -->|Lô thu| E[Sửa dữ liệu lô]
    C --> F[Xem trước với lý do]
    D --> F
    E --> F
    F -->|Cần đồng ý| G[Xác nhận Chủ HTX đã đồng ý]
    F -->|Đủ điều kiện| H[Lưu bản sửa]
    G --> H
    F -->|Lỗi hoặc không có thay đổi| I[Giữ form]
```

### 8. Truy vết lô, công bố và thu hồi

**Tác nhân:** người có quyền truy vết theo vùng, Chủ HTX khi công bố/thu hồi. **Điểm vào:** Truy vết lô hoặc chi tiết lô thu hoạch.

1. Tìm theo mã lô hoặc hóa đơn → `GET /api/harvest-lots/trace-search`. Tìm xuôi theo mã lô giống → `GET /api/harvest-lots/trace-by-seed-lot`. Kết quả dẫn đến lô thu.
2. Chi tiết → `GET /api/harvest-lots/{lotId}/trace` → xem vùng/bè, giống, chu kỳ, thu và các bản ghi liên quan theo quyền. Các nút phiếu nhập, hóa đơn và sửa truy xuất hiện theo quyền/cờ.
3. Công bố → `GET /api/harvest-lots/{lotId}/publish-check` → nếu dữ liệu sẵn sàng, xác nhận và `POST /api/harvest-lots/{lotId}/publish`. Thu hồi → xem trước ảnh hưởng, nhập lý do → `POST /api/harvest-lots/{lotId}/withdraw` → xem lại kết quả báo thương lái bằng `GET /api/harvest-lots/{lotId}/withdrawal-notices` khi có. Không đủ dữ liệu hoặc bị chặn thì màn hiển thị phản hồi tại chỗ. Nguồn: `src/features/traceability/pages/LotTraceSearchPage.tsx`, `src/features/traceability/components/SeedForward/SeedForward.tsx`, `src/features/traceability/pages/LotTracePage.tsx`, `src/features/traceability/services/lotTracingService.ts`.

```mermaid
flowchart TD
    A[Tìm mã lô hoặc hóa đơn] --> C[Chi tiết truy vết]
    B[Tìm xuôi từ lô giống] --> C
    C -->|Công bố| D[Kiểm tra dữ liệu]
    D -->|Đủ| E[Công bố]
    D -->|Thiếu| F[Hiện điều kiện còn thiếu]
    C -->|Thu hồi| G[Xem trước và nhập lý do]
    G --> H[Thu hồi và xem kết quả thông báo]
```

## Chỗ hở

| # | Mức | Mô tả | Bằng chứng (tệp:dòng) |
|---|---|---|---|
| 05-1 | Cao | Nút Lịch sử sửa đổi trên phiếu xuất hủy gọi `GET /api/product-disposals/{id}/history`, không thấy ở backend đối chiếu. Màn chuyển lỗi 404 thành danh sách rỗng, nên người xem không phân biệt được thiếu endpoint với chưa có lịch sử. | `src/features/farming/pages/OysterDisposalPage.tsx:85`, `src/features/farming/services/recordHistoryService.ts:5`, `src/features/farming/components/RecordHistory/RecordHistory.tsx:41`, BE `src/OMTS.Api/Controllers/ProductDisposalsController.cs:13`, BE `src/OMTS.Api/Controllers/RecordHistoryController.cs:17` |
| 05-2 | Cao | Lịch sử bè có lối vào cho người có `HARVESTS/View`. Màn tải chu kỳ cùng bè trước khi hiện tab Thu hoạch. Backend đòi thêm `CULTIVATION_CYCLES/View` cho danh sách chu kỳ, nên người chỉ có quyền xem thu hoạch không tới được tab của mình (suy luận). | `src/features/farming/pages/RaftDetailPage.tsx:106`, `src/features/farming/pages/RaftHistoryPage.tsx:37`, `src/features/farming/pages/RaftHistoryPage.tsx:46`, BE `src/OMTS.Application/Features/Cultivation/Cycles/CultivationCycleReadService.cs:58`, BE `src/OMTS.Application/Features/Cultivation/Cycles/CultivationCycleReadService.cs:111` |
| 05-3 | Cao | Danh sách Kế hoạch thu hoạch hiện theo `HARVEST_PLANS`, nhưng mục Đang thực hiện chỉ tải `/assigned`, cần `HARVESTS/View`. Người được cấp `HARVEST_PLANS/View` mà thiếu quyền xem thu có thể đọc kế hoạch qua API danh sách nhưng không xem được tại màn này (suy luận). | `src/utils/featureAccess.ts:26`, `src/features/farming/pages/HarvestPlansPage.tsx:59`, `src/features/farming/pages/HarvestPlansPage.tsx:81`, BE `src/OMTS.Api/Controllers/HarvestPlansController.cs:24`, BE `src/OMTS.Api/Controllers/HarvestPlansController.cs:46` |
| 05-4 | Cao | Nút Ghi nhật ký đi bè có cho người có `CULTIVATION_LOGS/Create`, nhưng đi qua màn Chu kỳ, nơi API chọn bè cần `CULTIVATION_CYCLES/View`. Người có quyền ghi nhật ký nhưng thiếu quyền xem chu kỳ không thể chọn bè từ lối vào này (suy luận). | `src/features/farming/pages/CultivationLogListPage.tsx:29`, `src/features/farming/pages/CyclesPage.tsx:44`, BE `src/OMTS.Api/Controllers/CultivationCyclesController.cs:29`, BE `src/OMTS.Application/Features/Cultivation/CultivationLogs/CultivationLogService.cs:55` |
| 05-5 | Vừa | Chỉ số nước hiện hai nút chụp/chọn ảnh khi đã chọn vùng, kể cả với người chỉ có `View`. Đọc ảnh và lưu số đo cần `WATER_MEASUREMENTS/Create`. Backend chặn khi người thiếu quyền thực hiện (suy luận). | `src/features/farming/pages/WaterPage.tsx:173`, `src/features/farming/pages/WaterPage.tsx:176`, BE `src/OMTS.Api/Controllers/ZoneWaterMeasurementsController.cs:37`, BE `src/OMTS.Api/Controllers/ZoneWaterMeasurementsController.cs:53` |
| 05-6 | Vừa | Nhật ký theo chu kỳ dùng `cycle.canEdit` để hiện nút ghi. Cờ đó mô tả trạng thái chu kỳ, bè và vùng. Người xem chu kỳ và nhật ký nhưng thiếu `CULTIVATION_LOGS/Create` vẫn có thể mở form rồi bị backend từ chối (suy luận). | `src/features/farming/pages/CultivationLogsPage.tsx:42`, `src/features/farming/pages/CultivationLogsPage.tsx:91`, BE `src/OMTS.Application/Features/Cultivation/Cycles/CultivationCycleDtos.cs:33`, BE `src/OMTS.Application/Features/Cultivation/CultivationLogs/CultivationLogService.cs:78` |
| 05-7 | Vừa | Bộ lọc vùng dùng chung lấy `data ?? []`, không dùng trạng thái tải hoặc lỗi. Khi tải vùng thất bại, người dùng không nhận được phản hồi trong bộ lọc lô giống, đợt ươm, lô thu, nhật ký hoặc xuất hủy (suy luận). | `src/features/farming/components/ZoneFilter/ZoneFilter.tsx:7`, `src/features/farming/pages/SeedLotsPage.tsx:29` |
| 05-8 | Thấp | Nút “Đem ươm lô này” mở màn chọn kế hoạch ươm chung mà không truyền mã lô. Người dùng phải kiểm lại lô được chọn trong bước lập kế hoạch hoặc ghi đợt ươm. | `src/features/farming/pages/SeedLotPage.tsx:49`, `src/features/farming/pages/NurseryStartPage.tsx:37`, `src/features/farming/pages/NurseryStartPage.tsx:118` |
| 05-9 | Thấp | Tài liệu chủ HTX ghi API ghi phiên thả dưới chu kỳ. Mobile hiện ghi phiên mới theo bè từ kế hoạch ngày làm, kể cả khi bè chưa có chu kỳ. | `docs/owner-features.md:27`, `src/features/farming/pages/SeedingPage.tsx:181`, `src/features/farming/services/cultivationService.ts:195` |
