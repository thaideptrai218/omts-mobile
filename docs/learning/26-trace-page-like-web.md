# 26. Trang truy xuất nguồn gốc trên điện thoại hiện đủ như bản web

Ngày 01/12/2026. Chủ dự án nhận xét: "truy xuất nguồn gốc của mobile thua web xa quá".

## Nguyên nhân

Cả hai bản đọc cùng một API công khai `GET /api/public/provenance/{qrToken}` (SCR-ORIGIN-01). Mobile chỉ khai báo và dùng khoảng một phần ba
dữ liệu: mã lô, sản phẩm, ngày thu hoạch, vùng, bè, số ngày nuôi, ngày thả giống. Những phần sau backend đã trả mà mobile bỏ qua:

- **Hợp tác xã:** ảnh bìa, logo, năm thành lập, giới thiệu, địa chỉ, điện thoại, email, trang web, mạng xã hội, chứng nhận.
- **Hóa đơn:** mã và ngày.
- **Mỗi lô:** vị trí bè trên bản đồ, ảnh thu hoạch, ảnh bè, nhà cung cấp giống, lời nhắn khi lô đã rút thông tin.
- **Giới thiệu sản phẩm:** mô tả, cỡ vỏ, ảnh.

## Cách sửa

Model `PublicOrigin.ts` khai báo đủ hợp đồng. Màn tra cứu (`TraceLookup`) giờ hiện `ProvenanceView`, dựng theo bố cục của bản web
nhưng giữ giao diện của app (chữ lớn, nút to):

| Khối | Nội dung |
|---|---|
| Đầu trang | Ảnh bìa HTX, "Nguồn gốc đã được công bố", tên sản phẩm, HTX, hóa đơn và ngày |
| Thẻ "Sản phẩm" | Các lô (`ProvenanceLotCard`): nhãn trạng thái, 4 thông tin, hành trình có mốc "Sau N ngày" và nhà cung cấp giống, vị trí, ảnh thu hoạch, ảnh bè; lô đã rút thông tin có lời nhắn và ngày rút. Sau đó là "Về sản phẩm" (`ProvenanceProducts`) |
| Thẻ "Hợp tác xã" | `ProvenanceCooperativeBlock`: giới thiệu, liên hệ, nút "Gọi hợp tác xã", chứng nhận với nhãn "Còn hiệu lực" hoặc "Sắp hết hạn" |
| Hóa đơn hủy hoặc chưa có lô | Tiêu đề, lời nhắn của máy chủ, nút gọi HTX |

## Khác bản web vì luật của Zalo

Mini App không được mở trang ngoài (CLAUDE.md mục 4), nên:

- **Bản đồ:** web mở Google Maps ở tab mới, còn Mini App không được rời app. Vì vậy vị trí bè nuôi hiện **ngay trong app** bằng bản đồ VIETMAP (nhà cung cấp trong nước app đã dùng ở màn bè):
  - bản đồ nhỏ có ghim, kèm tọa độ;
  - nút "Xem bản đồ lớn" mở sheet để kéo và phóng;
  - xem `PointMap` và `LocationPreview` trong `src/components`.
  - Gói bản đồ nặng nên chỉ nạp khi trang có vị trí (`lazy`), trang công khai vẫn mở nhanh.
  - Bè chưa có vị trí thì backend lấy vị trí vùng nuôi; cả hai đều chưa có thì trang ghi rõ "Bè … chưa có vị trí trên bản đồ".
- **Trang web, email, mạng xã hội:** hiện bằng chữ, không bấm được.
- **Gọi điện:** qua `openPhone` của Zalo (`callPhone` trong `zaloService`), không rời Mini App.
- **Ảnh:** xem to ngay trong app bằng `ImageViewer` của ZaUI.

## Vị trí bè ở màn truy vết lô của nhân viên

Chủ dự án yêu cầu: "ở cả phần truy xuất nguồn gốc, phải có cả vị trí bè nuôi". Màn truy vết lô (`/manage/lot-trace/:lotId`) cũng có mục "Vị trí bè nuôi".
API truy vết chỉ có mã bè, nên màn đọc tọa độ ở `GET api/rafts/{id}`:
- đọc lỗi (ví dụ không có quyền xem bè) thì không hiện mục này;
- bè chưa có tọa độ thì nhắc cập nhật ở màn bè.

## Kiểm tra

- `npm run typecheck`, `npm run lint`, vitest (thêm `provenanceText.test.ts`) và `npm run build` đều qua.
- Đã xem tận mắt ở khổ 360px với dữ liệu mẫu của bản web:
  - chạy `npm start` với `VITE_API_BASE_URL` trỏ tới một server giả trả trang mẫu (có thêm lô đã rút thông tin, chứng nhận và sản phẩm);
  - chụp bằng Chrome headless, giả lập điện thoại qua DevTools Protocol (`Emulation.setDeviceMetricsOverride`);
  - không có phần tử nào tràn ngang, trừ các lớp sóng trang trí vốn được cắt bớt;
  - bản đồ VIETMAP hiện ghim đúng vị trí, sheet bản đồ lớn có nút phóng.
- **Lưu ý khi chụp:** `chrome --headless --window-size=360,…` không cho khung nhìn 360px thật, nên chữ trông như bị cắt bên phải.
  Phải giả lập thiết bị qua DevTools Protocol mới đo đúng.
- Chưa thử trong Zalo bằng mã QR thật.
