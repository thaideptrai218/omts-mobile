# 23. Hóa đơn đã trả hàng vẫn hiện ở màn gửi khiếu nại

Ngày 01/12/2026. Mobile `develop` sau #33, backend `develop` (0462a149).

## Lỗi gặp phải

Thương lái mở "Gửi khiếu nại". Hóa đơn đã trả hàng vẫn nằm trong danh sách và bấm chọn được. Phải viết mô tả, chụp ảnh xong,
lúc gửi thì server mới từ chối: 409 MSG-GEN-09, "Sales invoice … is returned".

## Nguyên nhân

Khi nhận khiếu nại, backend (`QualityClaimSubmissionService.LoadClaimableAsync`) chặn ba trường hợp:

- hóa đơn không ở trạng thái Hoàn thành (đã hủy);
- hóa đơn có phiếu trả hàng chưa hủy (`SalesReturn.Standing`);
- hóa đơn đang có khiếu nại chưa xong: chờ HTX phản hồi (3701) hoặc chờ thương lái trả lời đề xuất (3704).

API hóa đơn của thương lái (`GET api/me/invoices`, `/{id}`) chỉ cho biết hóa đơn đã hủy (`isPaid` null). Nó không cho biết
hai trường hợp sau, nên màn chọn hóa đơn chỉ chặn được hóa đơn đã hủy.

## Cách sửa (chỉ ở mobile)

Người dùng chốt không sửa backend, vì API này web cũng dùng. Mobile tự suy ra từ khiếu nại của chính thương lái
(`GET api/me/quality-claims`, hàm `myClaimBlocks`, luật ở `claimBlocks`):

| Khiếu nại của hóa đơn | Kết luận |
|---|---|
| Đã xử lý (3706) với phương án trả lại toàn bộ hàng | Đã trả hàng: phiếu trả hàng lập theo khiếu nại đó vẫn còn. Hủy phiếu thì khiếu nại quay về Đã chấp nhận. |
| Chờ phản hồi (3701) hoặc HTX đã đề xuất (3704) | Đang có khiếu nại chưa xong |

| Màn | Đổi gì |
|---|---|
| Chọn hóa đơn | Ẩn hóa đơn đã hủy và đã trả hàng. Hóa đơn đang khiếu nại có nhãn "Đang khiếu nại", bấm vào thì mở khiếu nại đó. |
| Form khiếu nại (`?invoice=`) | Hóa đơn bị chặn thì không hiện form; có câu giải thích và nút "Xem khiếu nại của hóa đơn này". |
| Chi tiết hóa đơn | Nút "Gửi khiếu nại" đổi thành "Xem khiếu nại của hóa đơn này" khi bị chặn. |

Danh sách vẫn phân trang theo server. Mỗi trang ẩn bao nhiêu hóa đơn thì trừ bấy nhiêu vào tổng số, nên `hasMore` của `usePaged`
(`items.length < total`) vẫn đúng. Trang nào ẩn hết thì đọc tiếp trang sau, để màn không báo rỗng trong khi còn hóa đơn.

## Giới hạn

HTX có thể lập phiếu trả hàng không qua khiếu nại (`qualityClaimId` không bắt buộc). Khi đó app không biết hóa đơn đã trả hàng:
hóa đơn vẫn hiện và server chặn lúc gửi (MSG-GEN-09). Muốn chặn cả trường hợp này thì API hóa đơn của thương lái phải trả thêm cờ.

## Câu hỏi khi bảo vệ

- **Sao không gọi API kiểm tra từng hóa đơn?** Không có API đó cho thương lái. Danh sách khiếu nại là dữ liệu duy nhất thương lái
  đọc được mà có thông tin trả hàng.
- **Đọc khiếu nại lỗi thì sao?** App vẫn cho chọn và gửi. Server là chốt chặn cuối, nên lỗi đọc chỉ làm mất phần chặn sớm.

## Kiểm tra

`npm run typecheck`, `npm run lint` và test `claimText.test.ts` (vitest) đều qua. Chưa thử trong Zalo.
