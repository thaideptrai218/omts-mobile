# Tạo đơn đặt hàng trên điện thoại (04/12/2026)

## Vấn đề

Người dùng báo: "ở bên màn mobile chưa có nút tạo đơn mới: kiểu như khách vãng lai hoặc mình tạo hộ khách hàng hiện tại á, bên web có rồi".
Bản web có form "Đặt hàng" (`POST api/sales-orders`). Mobile chỉ đọc đơn để gắn vào phiếu cân, chưa có danh sách đơn, chưa xem được một đơn
và chưa tạo được đơn.

## Hợp đồng của backend

- Chức năng `SALES_ORDERS`, không theo vùng. Chủ HTX làm được mọi việc. Quản lý vùng có quyền Create chỉ lập đơn nguồn "Tại cảng" (`AtPort`).
  Kế toán chỉ xem.
- Thân `SaveSalesOrder`:
  - `walkInCustomer` bật đúng khi `customerId` rỗng; sai cặp này thì máy chủ trả 400 MSG01.
  - `source` bắt buộc.
  - Mỗi dòng gồm `productId`, `unitId`, `quantity`, `unitPrice` và cờ `priceDecidedByOwner`.
  - `deduplicationKey` làm lần gửi lại trả về đúng đơn đã lưu.
- Người không phải Chủ HTX nhập giá khác bảng giá, hoặc giảm giá cả đơn, thì máy chủ trả 409 `MSG-SALE-10`. Lỗi này kèm
  `confirmationField` (`lines[i].priceDecidedByOwner` hoặc `discountDecidedByOwner`) và `parameters` (tên hàng, đơn vị, giá niêm yết,
  giá nhập, tiền giảm). App hỏi "Chủ HTX đã đồng ý chưa?" rồi gửi lại với cờ đó bật. Mỗi lần máy chủ chỉ hỏi một điều, nên đơn vừa sửa
  giá vừa giảm giá sẽ được hỏi hai lần liên tiếp.

## Màn đã làm

| Màn | Đường dẫn | Ghi chú |
|---|---|---|
| Đơn đặt hàng | `/manage/sales-orders` | Lọc Đang mở, Hoàn thành, Đã hủy, Tất cả; tìm theo mã đơn, tên hoặc số điện thoại khách; nút "Tạo đơn mới" chỉ hiện cho người có quyền Create |
| Tạo đơn mới | `/manage/sales-orders/new` | Khách có hồ sơ hoặc Khách lẻ; dòng hàng có sản phẩm, đơn vị (mặc định Lồng nếu sản phẩm bán theo lồng), số lượng, đơn giá điền sẵn giá niêm yết; hẹn lấy hàng; nguồn đặt (chỉ Chủ HTX chọn); giảm giá; ghi chú; tiền tạm tính kèm thuế GTGT |
| Chi tiết đơn | `/manage/sales-orders/:id` | Trạng thái, khách, nguồn, người nhận đặt, tiến độ giao, các dòng hàng, tiền, hóa đơn của đơn; nút "Hủy đơn hàng" (thêm 11/12/2026) |

Chức năng `customerOrders` ("Đơn đặt hàng") nằm đầu nhóm Bán hàng của Chủ HTX, và có trong danh sách chức năng của Quản lý vùng và Kế toán.
Logic thuần nằm ở `src/features/sales/utils/orderForm.ts`, gồm đọc số, giá niêm yết theo đơn vị, tiền và thuế, kiểm tra form, dựng thân
gửi và câu hỏi tiếng Việt. Test cho logic này ở `orderForm.test.ts`.

Để lại cho bản web, đúng ranh giới "mobile làm việc nhẹ":

- Tiền khách trả trước.
- Sửa, hoàn thành đơn.
- Tạo hồ sơ khách mới ngay trong form.
- Gõ mã đơn tay.
- Chọn người nhận đặt và thời gian đặt.
- Chọn thuế suất cho từng dòng.

## Hủy đơn (thêm 11/12/2026)

Ban đầu việc hủy để cho bản web; người dùng báo thiếu nút nên đưa vào màn chi tiết đơn. Nút gọi `POST api/sales-orders/{id}/cancel` với lý do và
`rowVersion`. Backend không có API xóa hẳn đơn: đơn chuyển sang "Đã hủy" kèm lý do.

- Nút chỉ hiện khi `allowedActions` có `Cancel`: người xem là Chủ HTX (quyền Delete), đơn là Phiếu tạm hoặc Đang giao, và chưa có hóa đơn nào còn hiệu lực.
- Máy chủ không hủy theo kế hoạch thu hoạch và yêu cầu mua của đơn, nên bước xác nhận nói rõ điều đó.

## Lỗi gặp khi chạy thử: câu hỏi thứ hai không hiện

Lỗi hiện khi chạy kịch bản Puppeteer với máy chủ giả: Quản lý vùng nhập giá 28.000 (bảng giá 30.000) và giảm 10.000.

- Câu hỏi về giá hiện đúng.
- Bấm "Chủ HTX đã đồng ý" thì nhật ký máy chủ giả ghi lần POST thứ hai có `priceDecidedByOwner: true`, trả về 409
  `discountDecidedByOwner`.
- Màn không hiện câu hỏi giảm giá, cũng không báo lỗi gì.

Nguyên nhân: nút xác nhận làm `setQuestion(null)` (đóng sheet) rồi gửi lại. Máy chủ trả lời trong vài chục mili giây, nên
`setQuestion(câu mới)` mở lại sheet khi `Sheet` của ZaUI còn đang chạy hiệu ứng đóng. Kết quả là sheet đứng ở trạng thái ẩn. Trên mạng
chậm thì lỗi này ít gặp, nên kiểm tra bằng tay dễ bỏ sót.

Cách sửa (`SalesOrderFormPage.tsx`):

- Không đóng sheet khi gửi lại; `ConfirmSheet` nhận `busy` để khóa hai nút trong lúc chờ.
- Có câu hỏi mới thì nội dung sheet được thay tại chỗ.
- Lỗi khác thì đóng sheet và báo lỗi trên form.

Kiểm tra lại bằng cùng kịch bản: hai câu hỏi hiện lần lượt. Lần gửi cuối mang cả hai cờ và cùng một `deduplicationKey`, máy chủ trả 201
và màn chuyển sang chi tiết đơn DH000003.

## Kiểm tra

- `npx tsc --noEmit`, `npx eslint src --max-warnings=0`, `npm test` (279 test), `npm run build`.
- Chạy `npm start` với máy chủ giả, khung 390 px. Hai luồng đã thử:
  - Chủ HTX: đơn khách lẻ hai dòng, 2,5 Lồng Hàu sữa có thuế 8% và 10 kg Hàu thịt. Tạo xong thì mở chi tiết và hiện thông báo "Đã tạo đơn".
  - Quản lý vùng: khách có hồ sơ, giá khác bảng giá kèm giảm giá, qua hai câu hỏi.
- Chưa thử với backend staging và chưa thử trong Zalo.
