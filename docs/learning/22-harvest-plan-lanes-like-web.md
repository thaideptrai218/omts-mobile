# 22. Kế hoạch thu hoạch theo đơn và chọn luống lúc ghi nhận, làm giống bản web

Ngày 30/11/2026. Backend `develop` (omts-backend #180 trở đi) và web `develop` (omts-web #96).

## Lỗi gặp phải

Chủ HTX lập kế hoạch thu hoạch (KHT) trên web. Trên điện thoại có hai lỗi:

- Bè của kế hoạch không có nút "Ghi nhận thu hoạch".
- Mở được form thì lưu cũng bị từ chối, 400 MSG-GEN-01 trường `Lanes`.

## Nguyên nhân

Backend và web đã đổi cách làm:

- **Lập KHT:** mỗi dòng là một bè, kèm số lồng dự kiến, số người cần và người phụ trách. Dòng không có luống: web luôn gửi `laneNumbers: []`.
  Lưu xong, backend tạo một kế hoạch ngày làm (KNL) cho từng bè để mời người.
- **Ghi nhận thu:** người thu chọn luống của chuyến này. Mỗi luống có thể kèm phần trăm thu thêm và đánh dấu thu hết.
  `POST api/rafts/{bè}/harvest-lots` bắt buộc có `laneNumbers`.
- **Bỏ nhận, bàn giao và hoàn thành bằng tay.** Phiếu tạm đủ người thì Chủ HTX bấm "Chốt kế hoạch" (`confirm`). Kế hoạch tự hoàn thành khi mọi bè xong.
- **Nhận đơn:** yêu cầu mua không có KNL riêng thì backend xét KHT của đơn. Đơn nhận được khi mọi bè của KHT đó đủ người.

Mobile vẫn theo cách cũ ở bốn chỗ:

- Nút ghi nhận chỉ hiện khi dòng có luống "Planned".
- Form ghi nhận không gửi luống.
- Nút nhận đơn chỉ xét KNL riêng của yêu cầu.
- Không có nút chốt kế hoạch.

## Cách sửa

| Màn | Đổi gì |
|---|---|
| Ghi nhận thu hoạch (`HarvestRecordPage`, `HarvestLanePicker`) | Đọc luống của bè ở `GET api/rafts/{bè}/harvest-lots`. Bấm ô luống để chọn; luống không chọn được hiện lý do. Phần trăm mặc định là phần còn lại của luống. "Thu hết" tự bật khi phần trăm bằng phần còn lại. Gửi `laneNumbers`, `finishedLaneNumbers`, `lanePercents` (chuỗi JSON `{"1":100}`) và `workDayPlanId`. Người thu lấy theo KNL của bè. |
| Kế hoạch (`HarvestPlanPage`) | Nút ghi nhận hiện cả với dòng không có luống. Mỗi bè có số người và nút mở KNL để mời người. Có nút "Chốt kế hoạch". |
| Lập kế hoạch (`HarvestPlanNewPage`, `/manage/harvest-plans/new?order=`) | Lấy giờ nhận hàng và sản phẩm từ `order-draft`, danh sách bè từ `eligible-rafts`. Mỗi dòng gồm bè nuôi sản phẩm của đơn, số lồng (gợi ý phần còn thiếu), số người và người phụ trách. Có bảng "Đáp ứng đơn hàng". |
| Yêu cầu mua của Chủ HTX | Nút "Lập kế hoạch thu hoạch" mở màn trên. Khối KHT hiện "đủ người 5/5". Nhận đơn được khi KNL riêng đủ người, hoặc mọi KHT của đơn đủ người. |

## Câu hỏi khi bảo vệ

- **Vì sao chọn luống lúc thu, không chọn lúc lập kế hoạch?** Lúc lập kế hoạch chưa biết luống nào hàu đủ lớn. Ra bè mới thấy, và một luống có thể thu nhiều chuyến.
  Phần trăm ghi lại mỗi chuyến lấy bao nhiêu của luống.
- **"Thu hết" khác gì 100%?** "Thu hết" là phần còn lại của luống, không phải 100% của cả luống. Luống đã thu 40% thì thu hết là 60%.
  Không gửi phần trăm thì backend tự lấy phần còn lại. Cộng lại đủ 100% thì backend tự đánh dấu thu hết.
- **Vì sao nhận đơn xét KHT?** Đơn phải có đủ người đi thu trước khi hứa với thương lái (quyết định 29/11/2026).
  Một KHT có nhiều bè, mỗi bè một KNL riêng, nên phải mọi bè đủ người.

## Còn lại

- Chưa thử trong Zalo, mới chạy lint và typecheck.
- Form lập KHT trên điện thoại chưa có bước mời người ngay trong form như web. Mời người ở KNL của từng bè sau khi lưu.
- Form cũng chưa sửa được KHT đã lưu; sửa ở bản web.
