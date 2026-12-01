# 25. Khiếu nại theo sơ đồ BF-05.1: thương lái chọn cách xử lý, mặc cả giá, Kế toán trả tiền

Ngày 01/12/2026. Backend nhánh `feature/OMTS-223-claim-negotiation` (cần merge và deploy trước), mobile nhánh `feature/OMTS-223-claim-exchange` (nối tiếp #34).

## Vì sao phải đổi

Trước đây Chủ HTX "chấp nhận" là chốt luôn một cách xử lý (trả hàng, hoặc giảm giá một số tiền). Thương lái chỉ đồng ý hoặc không đồng ý, một lần.
Sơ đồ BF-05.1 mà chủ dự án đưa ngày 01/12/2026 làm khác:

1. Chủ HTX xem khiếu nại, chấp nhận hoặc từ chối.
2. Chấp nhận thì thương lái **chọn**: trả lại hàng, hoặc đề nghị giảm giá cả hóa đơn.
3. Giảm giá thì hai bên **đưa qua lại** số tiền đến khi một bên đồng ý mức của bên kia.
4. Trả hàng thì thương lái mang hàu về; Chủ HTX xem bằng mắt hoặc theo kinh nghiệm, chọn từng dòng **bán lại** cho thương lái khác hay **bỏ đi**.
5. Lưu phiếu trả hàng hoặc giảm giá thì công nợ giảm. Phần công nợ không trừ hết là tiền HTX nợ lại thương lái: **Kế toán** quyết trả lại
   (tiền mặt, chuyển khoản) hoặc để trừ vào đơn sau, rồi Chủ HTX nhận thông báo.

Luật chốt thêm cùng ngày, sau khi xem luồng:

- Chủ HTX **chỉ chấp nhận**, không kèm phương án; thương lái luôn tự chọn. Phương án do client cũ gửi kèm thì backend bỏ qua.
- Mức giảm, dù thương lái đề nghị hay Chủ HTX đề nghị lại, **tối đa 50% tổng hóa đơn**, làm tròn xuống tới đồng (`maxPriceCut`).
- Thương lái **không đồng ý** thì thành **trả hàng**. Không còn kết thúc khiếu nại mà không xử lý gì; trạng thái 3705 không còn được dùng.

## Trạng thái và đường đi

```
Chờ phản hồi (3701) ──HTX chấp nhận──▶ Chờ thương lái (3704) ──trả hàng / đồng ý / không đồng ý──▶ Đã thống nhất (3703) ──lập phiếu──▶ Đã xử lý (3706)
       │                                     │  ▲                                                     ▲
       └─HTX từ chối─▶ Từ chối (3702)         │  └──HTX đề nghị lại──┐                                 │
                                              └──đề nghị giảm X (≤ 50%)──▶ Chờ HTX duyệt giá (3707) ──HTX đồng ý X──┘
```

3707 là trạng thái mới (chủ dự án chọn thêm trạng thái thay vì dùng lại trạng thái cũ). Mỗi bước ghi một "lượt" (`rounds`) để cả hai bên xem lại
các mức đã đưa.

| Người | Màn mobile | Bấm | API |
|---|---|---|---|
| Chủ HTX | Chi tiết khiếu nại | Chấp nhận khiếu nại (chỉ chấp nhận) | `POST /api/quality-claims/{id}/accept` |
| Thương lái | Khiếu nại của tôi | Trả lại toàn bộ hàng | `POST /api/me/quality-claims/{id}/choose-return` |
| Thương lái | Khiếu nại của tôi | Đồng ý giảm X (khi HTX đề nghị lại) | `POST /api/me/quality-claims/{id}/accept-offer` |
| Thương lái | Khiếu nại của tôi | Đề nghị giảm giá / mức khác | `POST /api/me/quality-claims/{id}/propose-price-cut` |
| Thương lái | Khiếu nại của tôi | Không đồng ý, trả lại hàng | `POST /api/me/quality-claims/{id}/decline-offer` (thành trả hàng) |
| Chủ HTX | Chi tiết khiếu nại | Đồng ý giảm X | `POST /api/quality-claims/{id}/approve-price-cut`, rồi mở màn ghi giảm giá |
| Chủ HTX | Chi tiết khiếu nại | Đề nghị mức khác | `POST /api/quality-claims/{id}/counter-offer` |
| Chủ HTX | Nhận hàng trả về | Lập phiếu trả hàng | `GET .../sales-return/preview`, `POST /api/sales-invoices/{id}/sales-return` |
| Chủ HTX | Ghi giảm giá vào hóa đơn | Ghi giảm X | `GET /api/sales-price-adjustments/preview`, `POST /api/sales-price-adjustments` |
| Kế toán | Trả lại tiền khách (đã có) | Trả tiền mặt hoặc chuyển khoản | `POST /api/customer-payments` loại `PaidBack` (DEBT-02.3) |

Thông báo: thương lái trả lời thì Chủ HTX nhận `QUALITY_CLAIM_TRADER_ANSWER`; Chủ HTX trả lời mức giảm thì thương lái nhận
`QUALITY_CLAIM_COOPERATIVE_ANSWER`. Cả hai mở thẳng khiếu nại.

## Cách làm ở mobile

- **Một nơi cho luật hiển thị:** `claimText.ts` có nhãn trạng thái theo người xem (`claimStatus(c, forTrader)`), câu cho từng lượt (`roundText`), và
  `claimBlocks` coi 3707 là khiếu nại chưa xong (hóa đơn chưa nhận khiếu nại mới).
- **Thương lái** (`ClaimDetailPage`, phần `TraderMoves`): nút đổi theo lượt.
  - Vừa được chấp nhận: "Trả lại toàn bộ hàng", "Đề nghị giảm giá".
  - HTX đề nghị lại một mức: "Đồng ý giảm Y", "Đề nghị mức giảm khác", "Không đồng ý, trả lại hàng".
  - Mỗi nút mở `ClaimMoveSheet` để hỏi lại, kèm lời nhắn. Ô số tiền lớn hơn 0 và tối đa 50% tổng hóa đơn.
- **Chủ HTX** (`QualityClaimDetailPage`): nút ở chân màn đổi theo trạng thái. Chấp nhận chỉ hỏi lại kèm lời nhắn. Đề nghị lại dùng `ClaimOfferSheet`:
  mức giảm khác (tối đa 50%), đề nghị trả hàng, hoặc để thương lái chọn lại.
- **Nhận hàng trả về** (`ClaimReturnPage`): mỗi dòng có hai nút "Bán lại" / "Bỏ đi", mặc định "Bỏ đi" như backend. Lô bị bỏ hàu mà còn đang bán thì server trả
  409 kèm `confirmationField: thrownAwayLots` (MSG-HARVEST-02). Màn hỏi "Lô còn bán tiếp không?", rồi gửi lại cùng câu trả lời; server hỏi tiếp lô sau nếu còn.
- **Ghi giảm giá** (`ClaimPriceCutPage`): số tiền là mức đã thống nhất, server tự lấy. Màn chỉ cần lý do.
- **Không gửi `refund`**: hai màn trên không trả tiền ngay. Màn cho biết phần HTX nợ lại thương lái và nói Kế toán sẽ xử lý.

## Câu hỏi khi bảo vệ

- **Vì sao thêm trạng thái 3707 mà không dùng lại "Chờ phản hồi"?** Khi đó Chủ HTX sẽ không phân biệt được khiếu nại mới với mức giảm vừa được đề nghị.
  Nút "Từ chối khiếu nại" cũng sẽ hiện sai chỗ.
- **Mặc cả có giới hạn số lượt không?** Không. Mỗi lượt là một dòng trong `QualityClaimRounds`. Tới lượt ai thì người đó mới bấm được, server chặn bằng trạng thái.
- **Sao không trả tiền ngay khi lưu phiếu?** Theo sơ đồ, việc trả tiền thuộc Kế toán. Tiền có thể để trừ vào đơn sau nếu thương lái muốn.
  Phiếu chỉ hạ công nợ, phần âm là HTX nợ lại.
- **Hai người cùng bấm thì sao?** Mỗi bước kiểm tra trạng thái trước. Người bấm sau nhận MSG-GEN-09 kèm trạng thái mới, và màn tự tải lại.

## Kiểm tra

- Mobile: `npm run typecheck`, `npm run lint`, `npx vitest run` qua.
- Backend: build 0 cảnh báo; `has-pending-model-changes` không còn thay đổi; unit test của Application, Domain và Infrastructure qua.
  Test integration mới viết theo luồng chưa chạy được, vì bộ dựng dữ liệu bán hàng trên `develop` đang hỏng: thiếu mức thuế trong DB bộ nhớ, và lô phải ghi theo
  kế hoạch thu hoạch.
- Chưa thử trong Zalo. Cần merge PR backend, deploy staging, rồi deploy Mini App.
