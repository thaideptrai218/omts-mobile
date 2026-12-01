# 24. Thương lái trả lời đề xuất trả hàng hoặc giảm giá

Ngày 01/12/2026. Backend `develop` (0462a149).

## Lỗi gặp phải

Chủ HTX trả lời khiếu nại bằng đề xuất trả hàng hoặc giảm giá. Màn khiếu nại của thương lái không có nút đồng ý hay không đồng ý.
Trạng thái hiện bằng chữ tiếng Anh của server ("Offer made"), và khối "Phản hồi của HTX" ghi "Không chấp nhận khiếu nại".

## Nguyên nhân

Mobile làm theo luồng cũ: Chủ HTX "chấp nhận" là xong (3703). Backend đã đổi theo câu trả lời của PM ngày 12/11:

| Bước | Trạng thái | Ai làm |
|---|---|---|
| Chủ HTX chọn phương án (trả lại toàn bộ hàng, hoặc giảm giá kèm số tiền) | HTX đã đề xuất (3704) | Chủ HTX |
| Đồng ý (`POST api/me/quality-claims/{id}/accept-offer`) | Đã đồng ý (3703) | Thương lái |
| Không đồng ý (`.../decline-offer`) | Không đồng ý (3705) | Thương lái |
| Lập phiếu trả hàng hoặc giảm giá theo đề xuất đã đồng ý | Đã xử lý (3706) | Chủ HTX, trên web |

Hai lệnh của thương lái nhận lời nhắn tùy chọn (`note`, tối đa 1000 ký tự) và chỉ chạy khi khiếu nại đang 3704. Trả lời rồi thì
server trả MSG-GEN-09. Mobile chưa gọi hai lệnh này và không biết ba trạng thái mới.

## Cách sửa

- `ClaimDetailPage`: khi khiếu nại đang "HTX đã đề xuất" thì có phần "Trả lời đề xuất", gồm lời nhắn và hai nút "Đồng ý đề xuất" /
  "Không đồng ý". Bấm nút thì hỏi lại (`ConfirmSheet`), vì chỉ trả lời được một lần.
- `ClaimAnswer` (dùng chung cho thương lái và Chủ HTX): hiện đề xuất kèm số tiền giảm, lời nhắn hai bên, lúc trả lời và bước tiếp theo
  theo từng trạng thái.
- `claimStatus`: thêm nhãn tiếng Việt cho 3704, 3705, 3706. Thương lái thấy "Chờ bạn trả lời", Chủ HTX thấy "Chờ thương lái trả lời".
- Thông báo MSG-CLAIM-02 có số tiền giảm (`offer_amount`) và câu "Bấm để đồng ý hoặc không đồng ý."

## Không làm

- **Thương lái sửa khiếu nại hoặc đề xuất lại:** backend không có API cho việc này. Thương lái không đồng ý thì gửi khiếu nại mới,
  vì backend chỉ chặn khiếu nại mới khi đang 3701 hoặc 3704.
- **Chủ HTX đề xuất giảm giá trên mobile:** `AcceptClaimSheet` chưa có ô số tiền, mà backend bắt buộc số tiền với phương án giảm giá.
  Chủ HTX đang đề xuất trên web.

## Câu hỏi khi bảo vệ

- **Đồng ý có trừ nợ ngay không?** Không. Đề xuất và câu trả lời không đổi hóa đơn hay công nợ. Chỉ phiếu trả hàng (CLAIM-03) hoặc
  phiếu giảm giá (SALE-07) do Chủ HTX lập mới đổi, và khi đó khiếu nại sang "Đã xử lý".
- **Vì sao hỏi lại trước khi gửi?** Mỗi đề xuất chỉ trả lời được một lần. Bấm nhầm thì không sửa được.

## Kiểm tra

`npm run typecheck`, `npm run lint`, `npx vitest run` (53 test) đều qua. Chưa thử trong Zalo.
