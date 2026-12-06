# Bỏ vai trò Kế toán, khung "Thử vai trò" và sửa thẻ dính nhau ở trang chủ (07/12/2026)

## Vấn đề

1. Chủ dự án hỏi vì sao một số vai trò có các khối "dính chặt vào nhau".
2. Trong lúc rà, chủ dự án hỏi "tôi làm gì làm kế toán trên mobile app?" rồi chốt: bỏ hẳn vai trò Kế toán trong code mobile.
   Chức năng của Kế toán mà Chủ HTX cũng có thì giữ, còn lại xóa.
3. Sau đó chốt thêm: xóa khung "Thử vai trò · bản dev".

## Bỏ vai trò Kế toán

- 12 chức năng của menu Kế toán có 11 cái nằm trong menu Chủ HTX, nên giữ. "Chi phí" chỉ Kế toán có (thực chất mở lại màn
  Phiếu nhập) nên xóa khỏi `FEATURES`, `FEATURE_HINTS`, `FEATURE_ROUTES`, `FEATURE_ACCESS`, `FEATURE_AREA`.
- `roleKeyFor` không còn trả `accountant`. Tài khoản chỉ có vai trò Kế toán (backend vẫn có, web vẫn dùng) nhận bộ chức năng
  của Nhân viên, vẫn lọc theo quyền thật, và có ô "Công việc của tôi" như mọi nhân viên.
- Chữ "Kế toán" vẫn giữ trong `roleName`, vì Chủ HTX vẫn cấp và đọc vai trò này ở màn tài khoản và vai trò.
- Comment nói "cho Kế toán" ở các màn công nợ, truy vết, xuất dùng đổi thành Chủ HTX. Màn "Tiền chờ xác nhận" không còn ghi
  "chờ kế toán xác nhận".

## Bỏ khung "Thử vai trò"

Đã xóa component `TestRoleSwitcher`, `testRoleService`, model `TestRole` và hai chỗ gọi ở trang chủ và Tài khoản. Muốn thử
từng vai trò thì dùng năm tài khoản demo ở màn liên kết của bản dev. Nhãn nhật ký `Development.TestRoleSwitched` vẫn giữ, vì
backend còn ghi loại này vào nhật ký.

## Rà khoảng cách

Cách làm:
- Sinh dữ liệu giả cho mọi lời gọi `api<T>()` từ chính kiểu `T` (trình biên dịch TypeScript), rồi chạy một máy chủ giả.
- Đăng nhập năm tài khoản demo và mở 130 màn: mọi route khi là Chủ HTX, các màn của từng vai trò khi là vai trò khác.
- Ở mỗi màn, đo khoảng trống giữa hai khối anh em có viền, nền hoặc bóng, đã trừ phần gờ bóng cứng chìa xuống.

Kết quả:
- **Dính thật (0px):** trang chủ Quản lý vùng và Nhân viên. Ba thẻ "Lời mời làm việc", "Chấm công · Quét mã", "Công việc của
  tôi" đặt thẳng trong `screen__body`. `.area-card` chỉ có `margin-bottom: 5px` cho gờ, còn khoảng 16px là do lưới
  `.area-cards` tạo ra, mà menu Chủ HTX có lưới này còn trang chủ nhân viên thì không. Sửa: bọc ba thẻ trong
  `<div className="area-cards">`, và đổi quy tắc `.sea-note + .area-card` thành `.sea-note + :is(.area-card, .area-cards)`
  để giữ 14px dưới dòng chào.
- **Dính (0 đến -3px), chỉ ở bản dev:** khung "Thử vai trò" và nút "Thử thanh toán" ở trang chủ và Tài khoản. Khung đã xóa,
  nút được bọc trong `.block` (cách 28px như mọi mục).
- **Không phải lỗi:**
  - dòng của `dl.info`, `ul.list`, `.rows`, `cage-grid` liền nhau có vạch kẻ, đúng thiết kế;
  - khoảng 8 đến 9px là khoảng 12px trừ gờ bóng 3 đến 4px của thẻ hoặc nút;
  - nhãn nhỏ xếp chồng cách 6px.
- Rà lại sau khi sửa: không còn chỗ dính ngoài các trường hợp trên.

## Lỗi gặp khi rà (công cụ, không phải app)

| Lệnh | Kết quả | Nguyên nhân | Sửa |
|---|---|---|---|
| Sửa `gen-mock.mjs` bằng heredoc chứa regex | `Error: out_.sort(... /[^/]+/g ...)`, không ghi gì | Git Bash bỏ dấu `\` trong heredoc | Sửa bằng công cụ Edit |
| `node sweep.mjs ... "/manage/purchases /" owner` | `pushState ... URL 'file:///C:/Program'` | Git Bash đổi đối số bắt đầu bằng `/` thành đường dẫn Windows | Chạy với `MSYS_NO_PATHCONV=1` |
| Lượt rà đầu | 9 màn hiện màn báo lỗi (`Cannot read properties of null (reading 'items')`, `overview.data?.find is not a function`, `result.page.items is not iterable`) | Dữ liệu giả sai, app không lỗi: kiểu giao `A & B` sinh `null`; đường dẫn ghép query (`awaiting-confirmation${query()}`) cần ít nhất một ký tự nên rơi vào mẫu của màn chi tiết; trang chủ gọi cùng đường dẫn với kiểu hẹp `{page:{total}}` | Xử lý kiểu giao, cho đuôi đường dẫn khớp chuỗi rỗng, chọn mẫu đầy đủ nhất khi trùng đường dẫn; rà lại không còn màn lỗi |
| Script node sửa `testRoleService.ts` | Ném lỗi ở cặp thay thế rỗng, phần sau không chạy | Một cặp `[old, new]` viết thừa có `old` rỗng | Bỏ cặp đó, chạy lại |

## Kiểm tra

`npx tsc --noEmit`, `npx eslint src --max-warnings=0`, `npx vitest run` (292 test), `npm run build`. knip không còn mã thừa.
Ảnh chụp trang chủ Nhân viên, Quản lý vùng và Tài khoản trên máy chủ giả. Chưa thử trên staging hay trong Zalo.
