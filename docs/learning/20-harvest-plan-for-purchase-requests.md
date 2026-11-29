# 20. Kế hoạch ngày làm thu hoạch cho yêu cầu mua, giá mỗi lồng và đề xuất điều chỉnh

Quyết định của chủ dự án ngày 29/11/2026, mã OMTS-223. Cần backend có omts-backend#171 (giá, đề xuất, đơn do Chủ HTX lập) và PR phần B
(kế hoạch thu hoạch gắn yêu cầu, chặn nhận đơn khi chưa đủ người).

## Vấn đề

Trước đây Chủ HTX nhận đơn cả khi chưa có người đi thu, nên có đơn nhận rồi mà không ai thu. Yêu cầu mua cũng không có giá, HTX và thương
lái thỏa thuận giá ngoài app. SRS v6.3 đã bỏ "kế hoạch thu hoạch" riêng và thay bằng kế hoạch ngày làm (LABOR-17) có loại Thu hoạch, Ươm giống,
Thả giống.

## Luồng mới

1. Thương lái gửi yêu cầu: sản phẩm, số lồng, **giá mỗi lồng**, ngày nhận. Chủ HTX lập thay khách gọi điện ở nút "Thêm đơn mới".
2. Chủ HTX có thể **đề xuất điều chỉnh** số lồng (không quá số đặt) và giá. Yêu cầu sang "Chờ thương lái đồng ý" (mã 3207).
   - Thương lái đồng ý: điều kiện mới có hiệu lực (`agreedCages`, `agreedPricePerCage`), yêu cầu quay về "Chờ HTX phản hồi".
   - Thương lái từ chối: yêu cầu bị hủy.
3. Chủ HTX lập **kế hoạch ngày làm loại Thu hoạch** cho yêu cầu (màn "Hôm nay", chọn Thu hoạch rồi chọn yêu cầu, hoặc bấm "Lập kế
   hoạch ngày làm" ở yêu cầu). Mỗi yêu cầu một kế hoạch, ngày làm không sau ngày nhận hàng.
4. Mời người như mọi kế hoạch ngày làm. Đủ người thì kế hoạch "Đủ người" (`staffed`).
5. Lúc đó nút **Chấp nhận đơn** mới bấm được; backend cũng chặn (400 `Work plan`). Từ chối đơn hoặc hủy yêu cầu thì kế hoạch chưa làm bị hủy theo.

## Dữ liệu đi đâu

| Màn | Gọi | Đọc |
|---|---|---|
| Yêu cầu mua (Chủ HTX) | `POST api/purchase-requests/{id}/propose`, `…/accept`, `…/decline`, `…/cancel` | `workPlan`, `proposal`, `agreedCages`, `agreedPricePerCage`, `canCancel` |
| Mua hàng của tôi (thương lái) | `POST api/me/purchase-requests` (có `pricePerCage`), `…/{id}/agree`, `…/{id}/refuse` | `canAnswerProposal`, `proposal` |
| Hôm nay, tạo kế hoạch | `POST api/work-day-plans` với `kind: "Harvest"`, `purchaseRequestId`, `raftId` | `purchaseRequest` trên kế hoạch |
| Thêm đơn mới | `POST api/purchase-requests` với `customerId` | |

## Câu hỏi khi bảo vệ

- **Vì sao chặn nhận đơn cả ở backend, không chỉ tắt nút?** Bản web cũng nhận đơn; chặn ở backend thì luật đúng ở mọi nơi.
- **Vì sao giá theo lồng mà hóa đơn theo kg?** Thương lái đặt theo lồng. Dòng đơn nháp ở đơn vị Lồng lấy giá này; hóa đơn vẫn cân kg ở cảng.
- **Đề xuất sau khi đã lập kế hoạch thì sao?** Không được: kế hoạch lập theo điều kiện cũ (400 `Work plan`).

## Còn lại

- Ghi lô thu hoạch trên mobile (#22) đang đi qua dòng KHT. Kế hoạch thu hoạch lập thẳng cho yêu cầu chưa có chỗ ghi lô: cần làm tiếp.
- SRS cần thêm trạng thái 3207 và MSG-SALE-27..29.
- Chưa thử trong Zalo; chưa chạy với staging (cần deploy hai PR backend).
