# 33. Vì sao bản phát hành vẫn có mã đăng nhập thử?

## Điều quan sát được

Ngày 16/12/2026, kiểm tra bản build Vite và các tệp JS, CSS trong `www/assets` trước khi dọn cho thấy tên tài khoản
mẫu và kiểu hiển thị của màn đăng nhập thử. Không tìm thấy giá trị mật khẩu thử. Màn thử thanh toán đã vắng mặt.

Một điều kiện khi chạy có thể ngăn màn hình xuất hiện nhưng trình đóng gói vẫn phải giữ những gì mã nguồn tham chiếu.
Trang liên kết nhập trực tiếp thành phần đăng nhập thử rồi đợi kết quả bất đồng bộ để chọn giao diện.
Ở màn thử thanh toán, điều kiện khi build bao quanh cả lệnh nhập động nên Vite có thể loại màn này.

## Luồng sau khi dọn

- `LinkAccountPage.tsx` hiển thị màn liên kết ngay. Khi người dùng bấm nút, `linkService.ts` lấy hai token từ SDK
  qua `zaloService.ts`, sau đó gọi `POST /api/auth/zalo/link`. Máy chủ quyết định tài khoản và quyền truy cập.
- `PayInvoicePage.tsx` chuyển dữ liệu đơn do máy chủ ký cho Checkout SDK. Ứng dụng nghe sự kiện
  `PAY_BY_CUSTOM_METHOD` của Zalo. Máy chủ vẫn xác nhận trạng thái thanh toán.
- Kịch bản trình duyệt cũ phụ thuộc vào dữ liệu Zalo do trang tự cung cấp. Đã gỡ cả kịch bản và các nhánh đọc dữ liệu đó.

## Lỗi gặp khi kiểm tra

1. `npm exec --offline --yes --package=playwright-core@1.61.1 -- where.exe playwright-core` báo
   `ENOTCACHED`. npm thiếu phản hồi từ registry để chạy ở chế độ ngoại tuyến dù có tên gói trong danh sách cache.
   Chạy lại lệnh khi có mạng, bỏ `--offline`, lấy được Playwright trong bộ nhớ đệm của npm. Không đổi phụ thuộc dự án.
2. Khi chạy Playwright bằng `node --input-type=module` trên Chrome, kiểm tra yêu cầu trang không có lỗi thất bại
   vì nhận `Object`. Theo dõi `unhandledrejection` cho thấy API `login` báo mã `-2000` ngay ở trang chủ.
   Nạp riêng `zmp-sdk/apis` 2.53.3 trên trang trống ngoài Zalo cũng cho đúng một lỗi này. SDK tự gọi đăng nhập khi nạp.
   So sánh hai lần chạy cho thấy ứng dụng không phát sinh thêm lỗi hoặc gọi API xác thực OMTS. Giữ nguyên SDK và
   cách xử lý lỗi trong ứng dụng. Cần kiểm tra đăng nhập thật trong Zalo trên điện thoại.

## Kết quả và câu hỏi khi bảo vệ

- `npm run lint`, `npm run typecheck`, `npm test` (489 bài) và `npm run build` thành công.
  Kiểm tra JS và CSS sau build không còn tên tài khoản mẫu, kiểu hiển thị đăng nhập thử hay đường dẫn thanh toán thử.
- Chrome ở 390 × 844 hiển thị ô tra cứu, dẫn đến màn liên kết, hướng dẫn mở Zalo và cho quay về tra cứu.
  Kiểm tra riêng các hàm dịch vụ với đầu vào kiểm thử xác nhận cách truyền tham số và hủy đăng ký sự kiện.
  Chưa thực hiện giao dịch hay liên kết thật.

**Làm sao chứng minh đã gỡ công cụ thử?** Kiểm tra cả đường dẫn, mã nguồn và nội dung gói sau build.
Mở giao diện chỉ cho biết người dùng nhìn thấy gì.

**Còn thử quyền bằng cách nào?** Liên kết số Zalo khớp với hồ sơ kiểm thử rồi đối chiếu menu và dữ liệu theo quyền máy chủ trả về.
