# 20. Bán hàu theo yêu cầu mua: giá mỗi kg, kế hoạch thu hoạch đủ người, trao đổi qua lại

Quyết định của chủ dự án ngày 29/11/2026, mã OMTS-223. Cần backend omts-backend#177. Hợp đồng API đầy đủ, nút theo trạng thái và checklist cho FE nằm ở
`back-end/omts-backend/docs/selling.md` (cùng workspace); file này chỉ giải thích phần mobile.

## Vấn đề

- Trước đây Chủ HTX nhận đơn cả khi chưa có người đi thu, nên có đơn nhận rồi mà không ai thu.
- Yêu cầu mua không có giá, HTX và thương lái thỏa thuận ngoài app. Bản #171 có giá nhưng tính theo lồng, trong khi hàu bán theo kg cân ở cảng.
- Thương lái chỉ đồng ý hoặc từ chối đề xuất của HTX, không thương lượng tiếp được.

## Luồng mới

1. Thương lái gửi **số lồng** và **giá mỗi kg**, ngày nhận. Form hiện "Khoảng 250 kg (25 kg mỗi lồng) · thành tiền khoảng 12.500.000 đ".
   Số kg một lồng lấy từ `kgPerCage` của sản phẩm (`GET /api/sales-products`). Chủ HTX lập thay khách gọi điện ở nút "Thêm đơn mới".
2. Chủ HTX bấm **"Lập kế hoạch ngày làm"** ở yêu cầu (hoặc màn Hôm nay, chọn Thu hoạch rồi chọn yêu cầu) và mời người.
3. Kế hoạch **đủ người** (`workPlan.staffed`) thì nút **Chấp nhận đơn** mới bấm được; backend cũng chặn (400 `Work plan`).
4. Không đủ người, hoặc muốn đổi gì, Chủ HTX **gửi điều chỉnh**: số lồng (không quá số đang đặt), giá mỗi kg, ngày nhận (không trước ngày thu hoạch).
   Gửi được cả khi đã có kế hoạch. Yêu cầu sang "Chờ thương lái đồng ý" (3207).
5. Thương lái có ba nút: **Đồng ý** (điều kiện của HTX có hiệu lực), **Gửi lại điều chỉnh** (số lồng, giá/kg, ngày nhận, lời nhắn; yêu cầu quay về
   chờ HTX), **Từ chối** (yêu cầu bị hủy, kế hoạch chưa làm bị hủy theo). Qua lại bao nhiêu lần cũng được.

## Dữ liệu đi đâu

| Màn | Gọi | Đọc |
|---|---|---|
| Mua hàng của tôi (thương lái) | `POST api/me/purchase-requests` (`pricePerKg`), `…/{id}/agree`, `…/{id}/counter`, `…/{id}/refuse` | `canAnswerProposal`, `proposal`, `estimate`, `earliestPickupDate` |
| Yêu cầu mua (Chủ HTX) | `POST api/purchase-requests/{id}/propose` (có `pickupDate`), `…/accept`, `…/decline`, `…/cancel` | `workPlan`, `proposal`, `counter`, `agreed*`, `estimate`, `canCancel` |
| Hôm nay, tạo kế hoạch | `POST api/work-day-plans` với `kind: "Harvest"`, `purchaseRequestId`, `raftId` | yêu cầu 3201 và 3207 chưa có kế hoạch |
| Thêm đơn mới | `POST api/purchase-requests` với `customerId` | |

Mã nguồn chính: `features/sales/components/CounterTermsSheet` (thương lái gửi lại), `ProposeTermsSheet` (Chủ HTX gửi điều chỉnh), `PurchaseWorkPlan`,
`EstimateHint` và `estimateOf` trong `salesService.ts`, `lastHarvestDay` (ngày làm thu hoạch không sau ngày nhận, giống `LastHarvestDay` của backend).

## Câu hỏi khi bảo vệ

- **Vì sao giá theo kg mà đặt theo lồng?** Thương lái đếm lồng khi đặt, nhưng hàu bán theo kg cân ở cảng. Số kg ước tính chỉ để hai bên thấy sản lượng;
  đơn nháp tính theo kg ước tính, hóa đơn theo kg cân thật.
- **Vì sao danh sách sản phẩm của thương lái không có giá?** SRS SALE-01 bước 1: sản phẩm đưa cho thương lái chọn không kèm giá. Danh sách chỉ có số kg một lồng.
- **Vì sao chặn nhận đơn cả ở backend, không chỉ tắt nút?** Bản web cũng nhận đơn; chặn ở backend thì luật đúng ở mọi nơi.
- **Thương lái gửi lại điều chỉnh thì kế hoạch đã lập ra sao?** Kế hoạch giữ nguyên. Ngày nhận gửi lại không được trước ngày làm của kế hoạch
  (`earliestPickupDate`). Số lồng tăng thì Chủ HTX mời thêm người hoặc gửi điều chỉnh tiếp.

## Còn lại

- Ghi lô thu hoạch cho kế hoạch lập thẳng cho yêu cầu (không qua KHT) chưa có màn hình.
- SRS cần thêm trạng thái 3207 và MSG-SALE-27..30.
- Chưa thử trong Zalo: cần deploy backend #177 lên staging.
