# 06. Bán hàng và thu tiền

## Tóm tắt

Bán hàng đi từ yêu cầu mua hoặc đơn đặt hàng đến thu hoạch, cân ở cảng, lập hóa đơn và thu tiền. Thương lái có các màn riêng để theo dõi yêu cầu, đối chiếu cân, xem và trả hóa đơn, gửi khiếu nại. Chủ HTX và người có quyền tương ứng xử lý hồ sơ khách, công nợ và các khoản thu, trả. Cột API đối chiếu phương thức và đường dẫn với backend `origin/develop` (`e02c0317`).

## Bảng màn hình

Các route dưới đây cần phiên. Quyền hiện mục lấy từ `FEATURE_ACCESS` và `ROLES`, thao tác ghi còn theo hành động, phạm vi và trạng thái bản ghi. Các màn kế hoạch thu hoạch theo bè và ghi nhận thu thuộc [05](05-vung-nuoi-va-nuoi-trong.md).

| Màn | Đường dẫn | Tệp trang | Ai mở được | Làm được gì | API | Đi tới |
|---|---|---|---|---|---|---|
| Mua hàng của tôi | `/account/purchases` | `src/features/sales/pages/MyPurchasesPage.tsx` | Thương lái theo `SalesGate` | Lập yêu cầu theo lồng, xem danh sách và phản hồi, đồng ý hoặc đề xuất lại điều kiện, từ chối, hủy khi được phép. | `GET /api/sales-products`, `GET /api/me/purchases`, `GET /api/me/purchase-requests/{id}`, `POST /api/me/purchase-requests`, `POST /api/me/purchase-requests/{id}/agree`, `POST /api/me/purchase-requests/{id}/counter`, `POST /api/me/purchase-requests/{id}/refuse`, `POST /api/me/purchase-requests/{id}/cancel` | Chi tiết tại chỗ |
| Phiếu cân của tôi | `/account/weighings` | `src/features/sales/pages/MyWeighingsPage.tsx` | Thương lái có phiên, backend trả phiếu của chính mình | Xem phiếu cân và trạng thái, ưu tiên phiếu cần trả lời trong trang đã tải. | `GET /api/me/weighings` | Chi tiết phiếu cân |
| Thương lái đối chiếu phiếu cân | `/account/weighings/:sheetId` | `src/features/sales/pages/MyWeighingSheetPage.tsx` | Thương lái của phiếu, ghi theo cờ backend | Ghi từng lồng của mình, khớp với HTX, đồng ý hoặc báo lồng sai. | `GET /api/me/weighings/{sheetId}`, `POST /api/me/weighings/{sheetId}/cages`, `PUT /api/me/weighings/{sheetId}/cages/{cageId}`, `DELETE /api/me/weighings/{sheetId}/cages/{cageId}`, `POST /api/me/weighings/{sheetId}/agree`, `POST /api/me/weighings/{sheetId}/dispute` | Ở lại phiếu hoặc danh sách |
| Hóa đơn của tôi | `/account/invoices` | `src/features/sales/pages/MyInvoicesPage.tsx` | Thương lái xem hóa đơn của mình theo backend | Xem số còn nợ, hóa đơn chi tiết, điều kiện thanh toán, khiếu nại và truy xuất. | `GET /api/me/invoices`, `GET /api/me/invoices/{id}`, `GET /api/me/quality-claims` | Thanh toán, khiếu nại hoặc truy xuất |
| Thanh toán hóa đơn | `/account/invoices/:id/pay` | `src/features/sales/pages/PayInvoicePage.tsx` | Thương lái của hóa đơn đủ điều kiện, backend kiểm tra | Xác nhận qua Checkout SDK, xem QR và hỏi trạng thái nhận tiền. | `POST /api/me/invoices/{invoiceId}/checkout`, `POST /api/me/checkouts/{id}/zalo-order`, `GET /api/me/checkouts/{id}` | Xem lại hóa đơn hoặc tạo lần thanh toán mới khi được phép |
| Yêu cầu mua | `/manage/purchase-requests` | `src/features/sales/pages/PurchaseRequestsPage.tsx` | Chủ HTX hoặc `PURCHASE_REQUESTS`, đọc cần `View`. Chủ HTX phản hồi và ghi hộ. | Lọc, mở yêu cầu, ghi hộ, điều chỉnh, chấp nhận, từ chối hoặc hủy. Xem kế hoạch để mời người. | `GET /api/purchase-requests`, `GET /api/purchase-requests/{id}`, `POST /api/purchase-requests`, `POST /api/purchase-requests/{id}/propose`, `POST /api/purchase-requests/{id}/accept`, `POST /api/purchase-requests/{id}/decline`, `POST /api/purchase-requests/{id}/cancel`, `GET /api/customers`, `GET /api/sales-products`, `GET /api/harvest-plans` | Chi tiết tại chỗ, đơn hàng, kế hoạch thu hoạch hoặc ngày làm |
| Đơn đặt hàng | `/manage/sales-orders` | `src/features/sales/pages/SalesOrdersPage.tsx` | Chủ HTX hoặc `SALES_ORDERS`. Đọc cần `View`, tạo cần `Create`. | Tìm theo mã/khách, lọc đơn mở, hoàn thành hoặc đã hủy. | `GET /api/sales-orders` | Tạo hoặc mở đơn |
| Tạo đơn đặt hàng | `/manage/sales-orders/new` | `src/features/sales/pages/SalesOrderFormPage.tsx` | Chủ HTX hoặc người có `SALES_ORDERS/Create` | Chọn khách lẻ hoặc hồ sơ, hàng, đơn vị, số lượng, giá, giảm giá và hẹn giao. | `GET /api/customers`, `GET /api/products`, `GET /api/sales-products`, `POST /api/sales-orders` | Chi tiết đơn |
| Chi tiết đơn đặt hàng | `/manage/sales-orders/:id` | `src/features/sales/pages/SalesOrderDetailPage.tsx` | `SALES_ORDERS/View`. Nút theo `allowedActions`. | Xem đơn, hóa đơn, kế hoạch. Hủy hoặc kết thúc khi cho phép. | `GET /api/sales-orders/{id}`, `GET /api/harvest-plans`, `POST /api/sales-orders/{id}/cancel`, `POST /api/sales-orders/{id}/finish` | Sửa đơn, lập hóa đơn, hóa đơn đã lập hoặc kế hoạch thu hoạch |
| Sửa đơn đặt hàng | `/manage/sales-orders/:id/edit` | `src/features/sales/pages/SalesOrderFormPage.tsx` | Đơn có hành động `Edit`, API cần `SALES_ORDERS/Edit` | Sửa đơn còn mở, xác nhận giá/giảm giá khi backend hỏi. | `GET /api/sales-orders/{id}`, `GET /api/customers`, `GET /api/products`, `GET /api/sales-products`, `PUT /api/sales-orders/{id}` | Chi tiết đơn |
| Lập hóa đơn từ đơn (mới, chưa commit) | `/manage/sales-orders/:orderId/invoice` | `src/features/sales/pages/InvoiceFormPage.tsx` | `SalesGate` cho Chủ HTX hoặc `SALES_INVOICES`. Lập cần `Create` và danh sách lô cần `HARVESTS/View`. | Đọc gợi ý từ đơn, chọn lô hoặc phiếu cân, thêm hàng, tính tiền, chọn cách thu và lưu hóa đơn. | `GET /api/sales-orders/{orderId}/invoice-draft`, `GET /api/harvest-lots/for-sale`, `GET /api/products`, `GET /api/sales-products`, `POST /api/sales-invoices` | Chi tiết hóa đơn |
| Sản phẩm bán | `/manage/sales-products` | `src/features/sales/pages/SalesProductsPage.tsx` | Chủ HTX theo `SalesGate` | Xem và sửa mặt hàng bán, giá và khả dụng. | `GET /api/sales-products`, `POST /api/sales-products`, `PUT /api/sales-products/{id}` | Danh sách cập nhật |
| Cân tại cảng | `/manage/weighings` | `src/features/sales/pages/WeighingsPage.tsx` | Chủ HTX theo `SalesGate` | Lọc lô chờ cân, có báo sai hoặc đã cân. | `GET /api/harvest-lots` | Danh sách phiếu cân của lô |
| Phiếu cân của lô | `/manage/weighings/:lotId` | `src/features/sales/pages/LotSheetsPage.tsx` | Chủ HTX theo `SalesGate` | Xem các phiếu và số lồng, mở hoặc tạo phiếu gắn đơn hoặc chưa gắn đơn. | `GET /api/harvest-lots/{lotId}/sheets`, `POST /api/harvest-lots/{lotId}/sheets`, `GET /api/harvest-lots/{lotId}`, `GET /api/sales-orders` | Chi tiết phiếu cân |
| Cân từng lồng và chốt phiếu | `/manage/weighings/:lotId/sheets/:sheetId` | `src/features/sales/pages/WeighingSheetPage.tsx` | Chủ HTX theo `SalesGate`, thao tác theo trạng thái phiếu | Ghi/sửa/xóa hoặc chuyển lồng, đổi đơn, xử lý báo sai, gửi số cân, chốt/chốt hộ hoặc mở lại. | `GET /api/harvest-lots/{lotId}/sheets`, `GET /api/harvest-lots/{lotId}`, `GET /api/sales-orders` và các API phiếu cân của HTX bên dưới. | Danh sách phiếu, giữ tại phiếu hoặc mở đích theo tình trạng |
| Hóa đơn bán (mới, chưa commit) | `/manage/invoices` | `src/features/sales/pages/InvoicesPage.tsx` | Chủ HTX hoặc `SALES_INVOICES`, đọc cần `View` | Tìm theo mã và lọc tất cả, chưa trả đủ hoặc đã hủy. | `GET /api/sales-invoices` | Chi tiết hóa đơn |
| Sửa hóa đơn (mới, chưa commit) | `/manage/invoices/:id/edit` | `src/features/sales/pages/InvoiceFormPage.tsx` | `SalesGate` và cờ `Edit`. Form tải lô theo `HARVESTS/View`. | Sửa dòng, nguồn lô và số tiền theo trạng thái, xử lý câu hỏi xác nhận. | `GET /api/sales-invoices/{id}`, `GET /api/sales-orders/{id}`, `GET /api/harvest-lots/for-sale`, `GET /api/products`, `GET /api/sales-products`, `PUT /api/sales-invoices/{id}` | Chi tiết hóa đơn |
| Chi tiết hóa đơn | `/manage/invoices/:id` | `src/features/sales/pages/InvoiceDetailPage.tsx` | `SALES_INVOICES/View`, các hành động theo cờ và quyền backend | Xem dòng, tiền, đơn và trạng thái gửi. Kết thúc bán, chọn QR truy xuất, gửi lại, sửa hoặc hủy hóa đơn. | `GET /api/sales-invoices/{id}`, `GET /api/sales-invoices/{id}/publish-check`, `POST /api/sales-invoices/{id}/finish`, `POST /api/sales-invoices/{id}/resend`, `POST /api/sales-invoices/{id}/cancel` | Sửa hóa đơn, đơn đặt hàng, truy xuất hoặc ở lại |
| Khách hàng | `/manage/customers` | `src/features/customers/pages/CustomersPage.tsx` | `CUSTOMERS/View`; nút thêm cần `Create`, công nợ cần quyền riêng | Tìm, lọc theo tình trạng và mở hồ sơ. | `GET /api/customers` | Thêm, chi tiết hoặc công nợ |
| Thêm khách hàng | `/manage/customers/new` | `src/features/customers/pages/CustomerFormPage.tsx` | `CUSTOMERS/Create` để lưu | Nhập loại khách, liên hệ, hóa đơn và ngân hàng. Có phản hồi khi trùng. | `GET /api/customer-settings`, `GET /api/banks`, `POST /api/customers` | Hồ sơ mới hoặc hồ sơ trùng |
| Chi tiết khách hàng | `/manage/customers/:id` | `src/features/customers/pages/CustomerDetailPage.tsx` | `CUSTOMERS/View`. Sửa, ảnh, gộp và đổi trạng thái dùng `Edit`. | Xem hồ sơ, sửa, đổi trạng thái, ảnh, mở hồ sơ giữ lại và công nợ nếu có quyền. | `GET /api/customers/{id}`, `PUT /api/customers/{id}/photo`, `DELETE /api/customers/{id}/photo`, `POST /api/customers/{id}/discontinue`, `POST /api/customers/{id}/resume` | Sửa, gộp, hồ sơ giữ lại hoặc công nợ |
| Sửa khách hàng | `/manage/customers/:id/edit` | `src/features/customers/pages/CustomerFormPage.tsx` | `CUSTOMERS/View` để đọc, `Edit` để lưu | Sửa dữ liệu hồ sơ, xử lý trùng hoặc xung đột phiên bản. | `GET /api/customers/{id}`, `GET /api/customer-settings`, `GET /api/banks`, `PUT /api/customers/{id}` | Chi tiết hồ sơ |
| Gộp hồ sơ khách hàng | `/manage/customers/:id/merge` | `src/features/customers/pages/CustomerMergePage.tsx` | `CUSTOMERS/Edit` để xem trước và gộp | Chọn hồ sơ giữ và hồ sơ gộp, xem ảnh hưởng, xác nhận và nhập lý do. | `GET /api/customers/{id}`, `GET /api/customers`, `GET /api/customers/{id}/merge-preview`, `POST /api/customers/{id}/merge` | Hồ sơ giữ lại hoặc đổi hướng gộp |
| Công nợ khách hàng | `/manage/customer-debts` | `src/features/customers/pages/CustomerDebtsPage.tsx` | `CUSTOMER_DEBTS/View` | Xem tổng, tìm người còn nợ hoặc được trả lại, mở tiền chờ nếu đủ quyền. | `GET /api/customer-debts` | Sao kê hoặc tiền chờ xác nhận |
| Sao kê công nợ | `/manage/customer-debts/:customerId` | `src/features/customers/pages/CustomerDebtPage.tsx` | `CUSTOMER_DEBTS/View`. Điều chỉnh cần `CUSTOMER_PAYMENTS/Edit`. | Đọc số dư, các hóa đơn và biến động theo kỳ, ghi/hủy điều chỉnh. | `GET /api/customer-debts/{customerId}/statement`, `POST /api/customer-debts/adjustments`, `POST /api/customer-debts/adjustments/{id}/cancel` | Hóa đơn, phiếu thu/trả, hồ sơ khách hoặc chi tiết khoản tiền |
| Lập phiếu thu | `/manage/customer-payments/new` | `src/features/finance/pages/ReceiptFormPage.tsx` | `CUSTOMER_PAYMENTS/View` để tải form, `Create` để lưu, `CUSTOMERS/View` nếu chọn khách | Ghi tiền đã nhận, chiết khấu, cách phân bổ hóa đơn. Xác nhận vượt nợ hoặc trùng mã nếu được hỏi. | `GET /api/customers`, `GET /api/customer-payments/form/{customerId}`, `POST /api/customer-payments` | Chi tiết phiếu thu hoặc chọn khách khác |
| Trả lại tiền | `/manage/customer-payments/pay-back` | `src/features/finance/pages/PayBackPage.tsx` | `CUSTOMER_PAYMENTS/View` để tải form, `Create` để lưu, `CUSTOMERS/View` nếu chọn khách | Ghi khoản đã trả trong giới hạn tiền HTX còn phải trả. | `GET /api/customers`, `GET /api/customer-payments/form/{customerId}`, `POST /api/customer-payments/pay-back` | Chi tiết phiếu trả hoặc chọn khách khác |
| Tiền chờ xác nhận | `/manage/customer-payments/awaiting` | `src/features/finance/pages/AwaitingPaymentsPage.tsx` | `CUSTOMER_PAYMENTS/View`, xác nhận cần `Edit` | Xem khoản chờ, chọn nhiều khoản đã rõ khách để xác nhận. | `GET /api/customer-payments/awaiting-confirmation`, `POST /api/customer-payments/confirmations` | Chi tiết khoản hoặc danh sách cập nhật |
| Chi tiết khoản thu hoặc trả | `/manage/customer-payments/:id` | `src/features/finance/pages/CustomerPaymentDetailPage.tsx` | `CUSTOMER_PAYMENTS/View`, xác nhận/hủy cần `Edit` | Xem số tiền, trạng thái và phân bổ, xác nhận khoản đã rõ khách, hủy có lý do. | `GET /api/customer-payments/{id}`, `POST /api/customer-payments/{id}/confirm`, `POST /api/customer-payments/{id}/cancel` | Hóa đơn liên quan hoặc ở lại |
| Tài khoản nhận tiền | `/manage/bank-account` | `src/features/finance/pages/BankAccountPage.tsx` | Chủ HTX theo backend | Xem tài khoản đang dùng và chọn tài khoản ngân hàng từ Sổ quỹ. | `GET /api/cooperative/receiving-bank-account`, `GET /api/cash-accounts`, `PUT /api/cooperative/receiving-bank-account` | Tài khoản đã lưu |
| Khiếu nại của tôi | `/account/claims` | `src/features/claims/pages/ClaimsPage.tsx` | Thương lái. Tài khoản nội bộ có quyền được chuyển sang màn quản lý. | Xem các khiếu nại đang theo dõi và mở form gửi mới. | `GET /api/me/quality-claims` | Lập, chi tiết hoặc màn quản lý |
| Gửi khiếu nại | `/account/claims/new` | `src/features/claims/pages/ClaimFormPage.tsx` | Thương lái của hóa đơn, còn hạn và đáp ứng điều kiện | Chọn hóa đơn, nhập nội dung và ảnh, gửi. | `GET /api/me/invoices`, `GET /api/me/invoices/{id}`, `GET /api/me/quality-claims`, `POST /api/me/sales-invoices/{invoiceId}/quality-claims` | Chi tiết khiếu nại |
| Chi tiết khiếu nại của tôi | `/account/claims/:id` | `src/features/claims/pages/ClaimDetailPage.tsx` | Thương lái của khiếu nại | Xem phản hồi, đồng ý, chọn trả hàng, đề xuất giảm giá hoặc từ chối phương án theo trạng thái. | `GET /api/me/quality-claims/{id}`, `POST /api/me/quality-claims/{id}/accept-offer`, `POST /api/me/quality-claims/{id}/choose-return`, `POST /api/me/quality-claims/{id}/propose-price-cut`, `POST /api/me/quality-claims/{id}/decline-offer` | Cùng màn hoặc hóa đơn |
| Khiếu nại chất lượng | `/manage/quality-claims` | `src/features/claims/pages/QualityClaimsPage.tsx` | Chủ HTX hoặc có `QUALITY_CLAIMS`, backend kiểm `View` theo phạm vi | Lọc và đọc danh sách. | `GET /api/quality-claims` | Chi tiết khiếu nại |
| HTX xử lý khiếu nại | `/manage/quality-claims/:id` | `src/features/claims/pages/QualityClaimDetailPage.tsx` | Đọc theo `QUALITY_CLAIMS/View`, Chủ HTX trả lời và xử lý | Xem hóa đơn, ảnh, chấp nhận, từ chối, đối đáp hoặc duyệt giảm giá. | `GET /api/quality-claims/{id}`, `POST /api/quality-claims/{id}/accept`, `POST /api/quality-claims/{id}/reject`, `POST /api/quality-claims/{id}/counter-offer`, `POST /api/quality-claims/{id}/approve-price-cut` | Nhận trả hàng, ghi giảm giá hoặc hóa đơn |
| Nhận hàu trả lại | `/manage/quality-claims/:id/return` | `src/features/claims/pages/ClaimReturnPage.tsx` | Chủ HTX theo màn, khiếu nại thống nhất trả hàng | Xem trước lượng/tiền, chọn dòng và cân nặng trả, nhập lý do và xác nhận nếu cần. | `GET /api/quality-claims/{id}`, `GET /api/sales-invoices/{invoiceId}/sales-return/preview`, `POST /api/sales-invoices/{invoiceId}/sales-return` | Chi tiết khiếu nại |
| Ghi giảm giá khiếu nại | `/manage/quality-claims/:id/price-cut` | `src/features/claims/pages/ClaimPriceCutPage.tsx` | Chủ HTX, khiếu nại đã thống nhất giảm giá | Xem trước ảnh hưởng hóa đơn và công nợ, nhập lý do và lưu giảm giá. | `GET /api/quality-claims/{id}`, `GET /api/sales-price-adjustments/preview`, `POST /api/sales-price-adjustments` | Chi tiết khiếu nại |

API bổ sung của màn cân từng lồng phía HTX:

- Đọc và ghi lồng: `GET /api/harvest-lots/{lotId}/sheets/{sheetId}/cages`, `POST /api/harvest-lots/{lotId}/sheets/{sheetId}/cages`, `PUT /api/harvest-lots/{lotId}/sheets/{sheetId}/cages/{cageId}`, `DELETE /api/harvest-lots/{lotId}/sheets/{sheetId}/cages/{cageId}`. Chuyển lồng dùng cùng API `PUT`.
- Quản lý phiếu: `PUT /api/harvest-lots/{lotId}/sheets/{sheetId}/order`, `DELETE /api/harvest-lots/{lotId}/sheets/{sheetId}`, `POST /api/harvest-lots/{lotId}/sheets/{sheetId}/weigh`, `POST /api/harvest-lots/{lotId}/sheets/{sheetId}/weighing/close`, `POST /api/harvest-lots/{lotId}/sheets/{sheetId}/weighing/reopen`.

## Luồng

### 1. Thương lái gửi yêu cầu mua theo lồng

**Tác nhân:** thương lái, Chủ HTX và nhân viên được mời khi có kế hoạch. **Điểm vào:** Mua hàng của tôi hoặc Yêu cầu mua của Chủ HTX.

1. Thương lái chọn sản phẩm đang bán, nhập số lồng nguyên dương và ngày nhận → xem lại → `POST /api/me/purchase-requests` → Chờ HTX phản hồi. Chủ HTX cũng có thể ghi hộ khách có hồ sơ bằng `POST /api/purchase-requests`.
2. Chủ HTX mở danh sách và chi tiết. Với yêu cầu có kế hoạch ngày làm riêng, mở kế hoạch để mời người. Với yêu cầu theo luồng hiện tại, mở kế hoạch thu hoạch của đơn, bố trí người theo từng bè rồi quay lại yêu cầu. Màn chỉ bật Nhận khi yêu cầu còn chờ và dữ liệu kế hoạch báo đủ người. Xem bước mời ở [03](03-nhan-cong.md) và lập kế hoạch theo bè ở [05](05-vung-nuoi-va-nuoi-trong.md).
3. Nhận → nhập số lồng chấp nhận, ngày nhận và thỏa thuận trả sau nếu có → `POST /api/purchase-requests/{id}/accept` → Đã chấp nhận. Từ chối → nhập lý do → `POST /api/purchase-requests/{id}/decline` → Đã từ chối.
4. Khi có điều kiện gửi điều chỉnh, Chủ HTX đề xuất số lồng/ngày/giá → Chờ thương lái trả lời. Thương lái đồng ý, gửi điều chỉnh lại hoặc từ chối đề xuất. Từ chối đề xuất có thể hủy yêu cầu ngay theo thao tác. Thương lái cũng có nút hủy khi bản ghi cho phép. Lỗi số lồng, ngày hoặc xung đột phiên bản hiện tại màn, kết quả thành công làm mới danh sách. Nguồn: `src/features/sales/pages/MyPurchasesPage.tsx`, `src/features/sales/pages/PurchaseRequestsPage.tsx`, `src/features/sales/components/PurchaseWorkPlan/PurchaseWorkPlan.tsx`, `src/features/sales/services/salesService.ts`.

```mermaid
flowchart TD
    A[Thương lái gửi số lồng và ngày nhận] --> B[Chờ Chủ HTX phản hồi]
    B -->|Cần bố trí đội| C[Kế hoạch thu và lời mời nhân viên]
    C -->|Đủ người| D[Chủ HTX chấp nhận]
    B -->|Từ chối có lý do| E[Đã từ chối]
    B -->|Gửi điều chỉnh| F[Chờ thương lái trả lời]
    F -->|Đồng ý hoặc hỏi lại| B
    F -->|Từ chối đề xuất| G[Đã hủy]
    B -->|Thương lái hủy khi được phép| G
    D --> H[Thương lái xem số lồng và ngày đã chốt]
```

### 2. Lập đơn đặt hàng và chuyển sang kế hoạch thu

**Tác nhân:** Chủ HTX hoặc Quản lý vùng được cấp quyền bán hàng. **Điểm vào:** Đơn đặt hàng hoặc đơn liên kết với yêu cầu mua.

1. Tạo đơn → chọn khách lẻ hoặc khách đã có hồ sơ, hàng, số lượng, đơn vị, giá, giảm giá và ngày giao → `POST /api/sales-orders` → Phiếu tạm. Nếu máy chủ hỏi đã được Chủ HTX đồng ý giá/giảm giá chưa, form giữ dữ liệu và gửi lại với cờ xác nhận.
2. Chi tiết → sửa đơn còn mở bằng `PUT /api/sales-orders/{id}`. Hủy có lý do → `POST /api/sales-orders/{id}/cancel` → Đã hủy nếu đơn chưa có hóa đơn còn hiệu lực. Đơn Đang giao có thể kết thúc bằng `POST /api/sales-orders/{id}/finish` → Hoàn thành khi trạng thái và quyền cho phép.
3. Với đơn có hành động `PlanHarvest`, Chủ HTX mở form kế hoạch thu hoạch đã truyền mã đơn. Sau khi lưu kế hoạch, tiếp tục ở [05](05-vung-nuoi-va-nuoi-trong.md). Lỗi lưu đơn, trạng thái hoặc dữ liệu cũ giữ người dùng tại màn. Nguồn: `src/features/sales/pages/SalesOrderFormPage.tsx`, `src/features/sales/pages/SalesOrderDetailPage.tsx`, `src/features/sales/components/OrderActions/OrderActions.tsx`, `src/features/sales/components/OrderHarvestPlans/OrderHarvestPlans.tsx`.

```mermaid
flowchart TD
    A[Chủ HTX hoặc Quản lý vùng lập đơn] --> B{Loại khách}
    B -->|Khách lẻ| C[Phiếu tạm]
    B -->|Khách có hồ sơ| C
    C -->|Sửa| C
    C -->|Chủ HTX lập kế hoạch thu| D[Chuyển sang kế hoạch theo bè]
    C -->|Hủy được| E[Đã hủy]
    C -->|Có giao hàng| F[Đang giao]
    F -->|Kết thúc được| G[Hoàn thành]
```

### 3. Cân tại cảng và thống nhất số cân

**Tác nhân:** Chủ HTX và thương lái của phiếu gắn đơn. **Điểm vào:** lô đã ghi thu, Cân tại cảng hoặc Phiếu cân của tôi.

1. Chủ HTX chọn lô → tải các phiếu → tạo hoặc mở phiếu. Cân từng lồng và lưu khối lượng. Có thể sửa, xóa, chuyển lồng hoặc đổi đơn khi cờ trạng thái cho phép. Màn giữ giao dịch chưa lưu và hỏi trước khi rời.
2. Bấm Hoàn tất → `POST /api/harvest-lots/{lotId}/sheets/{sheetId}/weigh` → ghi tổng số cân, gửi thương lái nếu có. Thương lái cân đối chiếu từng lồng. Khi khớp, bấm Đồng ý → `POST /api/me/weighings/{sheetId}/agree` → Đã đồng ý. Khi lệch, gửi `POST /api/me/weighings/{sheetId}/dispute` → Chờ HTX xử lý. Chủ HTX sửa hoặc giữ số có lý do rồi gửi lại.
3. Chủ HTX chốt → `POST /api/harvest-lots/{lotId}/sheets/{sheetId}/weighing/close` → Đã chốt. Nếu cần, Chủ HTX chốt hộ kèm lý do theo điều kiện của phiếu. Mở lại cần lý do và bị chặn khi đã có hóa đơn. Phiếu cân đã chốt có thể được chọn khi lập hóa đơn từ đơn. Nguồn: `src/features/sales/pages/LotSheetsPage.tsx`, `src/features/sales/pages/WeighingSheetPage.tsx`, `src/features/sales/pages/MyWeighingSheetPage.tsx`, `src/features/sales/components/WeighingClosing/WeighingClosing.tsx`.

```mermaid
flowchart TD
    A[Lô thu đến cảng] --> B[Chủ HTX cân từng lồng]
    B --> C[Gửi số cân]
    C --> D{Thương lái đối chiếu}
    D -->|Khớp| E[Đã đồng ý]
    D -->|Lệch| F[Báo lồng sai, chờ HTX]
    F --> B
    E --> G[Chủ HTX chốt phiếu]
    C -->|Chốt hộ khi được phép, có lý do| G
    G --> H[Phiếu đủ điều kiện lập hóa đơn]
```

### 4. Lập, kết thúc, sửa và hủy hóa đơn

**Tác nhân:** người có quyền hóa đơn trong vùng, Chủ HTX khi cần đồng ý. **Điểm vào:** Chi tiết đơn có hành động lập hóa đơn.

1. Lập hóa đơn → đọc gợi ý từ đơn và lô có thể bán → chọn phiếu cân hoặc nguồn lô theo form, điền số lượng, giá, giảm giá và cách thu tiền. `POST /api/sales-invoices` → hóa đơn đã lưu. Nếu máy chủ hỏi xác nhận riêng cho dữ liệu lệch hoặc điều kiện thu, trả lời rồi gửi lại.
2. Chi tiết → Kết thúc bán khi có thể → xem điều kiện QR truy xuất qua `GET /api/sales-invoices/{id}/publish-check` và gửi `POST /api/sales-invoices/{id}/finish` → hóa đơn hoàn thành, hiện trạng thái gửi hoặc lý do chưa gửi. Gửi lại dùng `POST /api/sales-invoices/{id}/resend`. QR ở đây mở thông tin nguồn gốc.
3. Sửa khi `allowedActions` có `Edit` → `PUT /api/sales-invoices/{id}` → hóa đơn cập nhật. Hủy → nhập lý do → `POST /api/sales-invoices/{id}/cancel`. Máy chủ có thể hỏi thêm về hoàn tiền mặt hoặc ảnh hưởng tới các khoản thu. Thành công chuyển Đã hủy và giữ chứng từ. Lỗi giữ tại màn hoặc bảng xác nhận. Nguồn: `src/features/sales/pages/InvoiceFormPage.tsx`, `src/features/sales/pages/InvoiceDetailPage.tsx`, `src/features/sales/components/CancelInvoice/CancelInvoice.tsx`, `src/features/sales/utils/invoiceQuestions.ts`.

```mermaid
flowchart TD
    A[Đơn có quyền lập hóa đơn] --> B[Chọn phiếu cân hoặc lô]
    B --> C[Lưu hóa đơn]
    C -->|Cần xác nhận| D[Trả lời câu hỏi của máy chủ]
    D --> C
    C -->|Kết thúc bán| E[Hóa đơn hoàn thành]
    C -->|Được sửa| F[Cập nhật hóa đơn]
    C -->|Được hủy| G[Nhập lý do và xác nhận ảnh hưởng tiền]
    E -->|Được hủy| G
    G --> H[Hóa đơn đã hủy]
```

### 5. Thương lái thanh toán hóa đơn qua Checkout SDK

**Tác nhân:** thương lái, HTX và backend xử lý giao dịch. **Điểm vào:** Hóa đơn của tôi, nút Thanh toán trên hóa đơn còn nợ.

1. Mở thanh toán → `POST /api/me/invoices/{invoiceId}/checkout` → backend tạo lần thanh toán và trả tham số đơn đã ký. App gọi `CheckoutSDK.createOrder` với tham số đó. Backend cấu hình phương thức riêng với `isCustom`. Đây là trạng thái Chờ xác nhận trên Zalo.
2. Người dùng chọn chuyển khoản bằng QR trên Zalo → sự kiện `PAY_BY_CUSTOM_METHOD` → `POST /api/me/checkouts/{id}/zalo-order`. Khi backend trả lần thanh toán còn hiệu lực và đã liên kết đơn Zalo, app tự vẽ QR từ `qr.content`, hiển thị thông tin chuyển khoản, cho lưu ảnh hoặc chép dữ liệu.
3. App hỏi `GET /api/me/checkouts/{id}` mỗi 4 giây khi ở trạng thái Chờ chuyển khoản, hỏi ngay khi `AppResumed` hoặc bấm “Tôi đã chuyển khoản”. Bộ hẹn dừng khi rời trạng thái chuyển khoản hoặc rời màn. Lỗi hỏi, lỗi vẽ QR và lỗi mở SDK có phản hồi. Hết hạn hoặc đã hủy thì có lựa chọn xem lại hóa đơn hoặc tạo mã mới.
4. Kết quả từ backend quyết định Đã nhận đủ, Đã nhận một phần, Chờ chuyển khoản, Hết hạn hoặc Đã hủy. Điều kiện nhận đủ trên client đọc từ `paidInFull`. Nút “Tôi đã chuyển khoản” chỉ tải lại trạng thái. Đối chiếu `CLAUDE.md` mục 10, luồng production trong mã dùng Checkout SDK, nhận callback phương thức riêng và vẽ QR trong app sau khi ghép mã đơn. Không thấy nhánh tự xác nhận đã nhận tiền, mở URL thanh toán ngoài app hoặc vẽ QR chuyển khoản trước bước Checkout. QR hóa đơn ở màn HTX là QR truy xuất. Nguồn: `src/features/sales/pages/PayInvoicePage.tsx:22`, `src/features/sales/pages/PayInvoicePage.tsx:28`, `src/features/sales/pages/PayInvoicePage.tsx:109`, `src/features/sales/pages/PayInvoicePage.tsx:130`, `src/services/zaloService.ts:117`, `src/features/sales/pages/InvoiceDetailPage.tsx:182`, BE `src/OMTS.Infrastructure/Payments/Checkout/CheckoutSignatures.cs:47`.

```mermaid
flowchart TD
    subgraph TL[Thương lái]
        T1[Gửi yêu cầu theo lồng]
        T2[Xem phản hồi]
        T3[Đối chiếu và đồng ý số cân]
        T4[Mở hóa đơn và chọn Thanh toán]
        T5[Xác nhận phương thức riêng trên Zalo]
        T6[Quét hoặc chép mã chuyển khoản trong app]
        T7[Xem số tiền backend đã ghi]
    end
    subgraph HTX[HTX]
        H1[Tiếp nhận hoặc lập đơn trực tiếp]
        H2[Lập kế hoạch thu và ghi lô]
        H3[Cân từng lồng và gửi số cân]
        H4[Chốt phiếu và lập hóa đơn]
    end
    subgraph BE[Máy chủ]
        B1[Tạo lần thanh toán và ký đơn]
        B2[Ghép mã đơn Zalo và trả dữ liệu QR]
        B3[Đối soát tiền và trả trạng thái]
    end
    T1 --> H1
    H1 -->|Phản hồi yêu cầu| T2
    H1 --> H2
    H2 --> H3
    H3 --> T3
    T3 --> H4
    H4 --> T4
    T4 --> B1
    B1 --> T5
    T5 --> B2
    B2 --> T6
    T6 --> B3
    B3 --> T7
```

### 6. Thu, xác nhận, trả tiền và xem công nợ

**Tác nhân:** Chủ HTX hoặc người có quyền công nợ/phiếu thu tương ứng. **Điểm vào:** nhóm Thu tiền, sao kê của khách hoặc khoản chờ xác nhận.

1. Từ Công nợ → chọn khách và kỳ → `GET /api/customer-debts/{customerId}/statement` → xem dư nợ, hóa đơn và biến động. Nếu có quyền, ghi hoặc hủy điều chỉnh có lý do qua API `adjustments`.
2. Lập phiếu thu → chọn khách → `GET /api/customer-payments/form/{customerId}` → nhập tiền đã nhận, chiết khấu và phương thức. Chọn hóa đơn cũ nhất hoặc tự phân bổ → `POST /api/customer-payments` → khoản đã ghi. Khi có câu hỏi vượt nợ hoặc trùng mã giao dịch, xác nhận trước khi gửi lại.
3. Tiền chờ xác nhận → tải danh sách → chọn các khoản đủ điều kiện → `POST /api/customer-payments/confirmations`. Từ chi tiết có thể xác nhận một khoản đã rõ khách hoặc hủy kèm lý do. Khoản chưa rõ khách được gắn nhãn riêng và không vào được lựa chọn xác nhận. Xem chỗ hở `06-1`.
4. Trả lại tiền → chọn khách có số được trả lại → `POST /api/customer-payments/pay-back` → phiếu trả đã ghi, có chi tiết và trạng thái. Tài khoản nhận tiền → Chủ HTX chọn tài khoản ngân hàng đang dùng trong Sổ quỹ và gửi `PUT /api/cooperative/receiving-bank-account`, xác nhận lại khi máy chủ yêu cầu. Lỗi quyền, xung đột hoặc dữ liệu chưa đủ có phản hồi tại thao tác. Nguồn: `src/features/customers/pages/CustomerDebtPage.tsx`, `src/features/finance/pages/ReceiptFormPage.tsx`, `src/features/finance/pages/AwaitingPaymentsPage.tsx`, `src/features/finance/pages/CustomerPaymentDetailPage.tsx`, `src/features/finance/pages/PayBackPage.tsx`, `src/features/finance/pages/BankAccountPage.tsx`.

```mermaid
flowchart TD
    A[Công nợ hoặc nhóm Thu tiền] --> B[Xem sao kê]
    B -->|Đã thu tiền| C[Lập phiếu và phân bổ]
    B -->|HTX còn phải trả| D[Ghi trả lại tiền]
    A --> E[Tiền chờ xác nhận]
    E -->|Đủ điều kiện| F[Xác nhận một hoặc nhiều khoản]
    E -->|Khoản sai| G[Hủy có lý do]
    E -->|Chưa rõ người trả| H[Chỉ hiện thông tin và tùy chọn hủy]
    A --> I[Chủ HTX chọn tài khoản nhận tiền]
```

### 7. Khiếu nại chất lượng, trả hàng hoặc giảm giá

**Tác nhân:** thương lái và Chủ HTX. **Điểm vào:** Hóa đơn của tôi hoặc Khiếu nại của tôi.

1. Thương lái chọn hóa đơn còn hạn `claimDeadline`, nhập mô tả và ảnh → `POST /api/me/sales-invoices/{invoiceId}/quality-claims` → Chờ phản hồi. Hóa đơn đã hủy, quá hạn hoặc bị chặn do khiếu nại khác có thông báo tương ứng. Backend kiểm lại điều kiện gửi.
2. Chủ HTX mở chi tiết. Từ chối có lý do → Đã từ chối. Chấp nhận mở nhánh thương lái chọn phương án. Có thể đưa ra hoặc điều chỉnh mức giảm giá trong khi hai bên trao đổi.
3. Thương lái chọn trả toàn bộ, đồng ý đề xuất hoặc đề nghị giảm giá → Chờ HTX duyệt giá hoặc Đã thống nhất, chờ xử lý. Nếu thương lái từ chối đề xuất thì màn hiện trạng thái phản hồi theo server.
4. Chủ HTX nhận hàng → xem trước và lưu phiếu trả qua API `sales-return`. Nếu đã thống nhất giảm giá thì xem trước rồi ghi `POST /api/sales-price-adjustments`. Thành công → Đã xử lý. Lỗi xác nhận, quyền, khối lượng hoặc số tiền giữ tại màn. Nguồn: `src/features/claims/pages/ClaimFormPage.tsx`, `src/features/claims/pages/ClaimDetailPage.tsx`, `src/features/claims/pages/QualityClaimDetailPage.tsx`, `src/features/claims/pages/ClaimReturnPage.tsx`, `src/features/claims/pages/ClaimPriceCutPage.tsx`.

```mermaid
flowchart TD
    A[Thương lái chọn hóa đơn còn hạn và gửi ảnh] --> B[Chờ HTX phản hồi]
    B -->|Từ chối| C[Đã từ chối]
    B -->|Chấp nhận| D[Chờ thương lái chọn phương án]
    D -->|Trả hàng| E[Đã thống nhất, chờ nhận hàng]
    D -->|Đề nghị giảm| F[Chờ HTX duyệt giá]
    F -->|Điều chỉnh đề xuất| D
    F -->|Đồng ý mức giảm| G[Đã thống nhất, chờ ghi giảm]
    E --> H[HTX nhận trả hàng, đã xử lý]
    G --> I[HTX ghi giảm giá, đã xử lý]
```

### 8. Quản lý khách hàng và sản phẩm bán

**Tác nhân:** người có quyền `CUSTOMERS` tương ứng và Chủ HTX đối với sản phẩm bán. **Điểm vào:** Khách hàng hoặc Sản phẩm bán.

1. Khách hàng → tìm/lọc hoặc bấm Thêm → ghi thông tin liên hệ, dữ liệu hóa đơn và tài khoản nếu có → `POST /api/customers` → hồ sơ mới. Sửa bằng `PUT /api/customers/{id}`. Hồ sơ trùng hoặc phiên bản cũ có phản hồi. Chi tiết còn cho đổi trạng thái và cập nhật ảnh theo quyền.
2. Gộp → chọn hồ sơ giữ lại và hồ sơ sẽ gộp → `GET /api/customers/{id}/merge-preview` → đọc ảnh hưởng. Đổi hướng gộp nếu máy chủ cho biết cần giữ hồ sơ kia. Nhập lý do và xác nhận điều kiện nếu cần → `POST /api/customers/{id}/merge` → mở hồ sơ giữ lại.
3. Ở Sản phẩm bán, Chủ HTX tải mặt hàng, sửa hoặc thêm qua API `sales-products`. Kết quả cập nhật danh mục dùng để chọn mặt hàng trong yêu cầu mua. Nguồn: `src/features/customers/pages/CustomerFormPage.tsx`, `src/features/customers/pages/CustomerDetailPage.tsx`, `src/features/customers/pages/CustomerMergePage.tsx`, `src/features/sales/pages/SalesProductsPage.tsx`.

```mermaid
flowchart TD
    A[Khách hàng] -->|Thêm hoặc sửa| B[Lưu hồ sơ]
    B -->|Trùng| C[Mở hồ sơ đã có]
    A -->|Gộp| D[Chọn hai hồ sơ và xem trước]
    D -->|Cần đổi hướng| D
    D -->|Đủ điều kiện| E[Mở hồ sơ giữ lại]
    F[Chủ HTX quản lý sản phẩm bán] --> G[Danh mục cập nhật]
```

## Chỗ hở

| # | Mức | Mô tả | Bằng chứng (tệp:dòng) |
|---|---|---|---|
| 06-1 | Cao | Người có `CUSTOMER_PAYMENTS/Edit` không thể xử lý khoản chưa rõ khách qua Mobile. Màn loại khoản khỏi lựa chọn xác nhận và chi tiết chỉ có hủy. Backend còn cho gắn hồ sơ/phân bổ hoặc ghi trả lại qua `settle`. Cần chủ dự án xác nhận phạm vi thao tác này trên Mobile. | `src/features/finance/pages/AwaitingPaymentsPage.tsx:57`, `src/features/finance/pages/AwaitingPaymentsPage.tsx:116`, `src/features/finance/pages/CustomerPaymentDetailPage.tsx:123`, BE `src/OMTS.Api/Controllers/CustomerPaymentsController.cs:92` |
| 06-2 | Cao | Form lập và sửa hóa đơn luôn tải danh sách lô có thể bán cùng dữ liệu chính. Service danh sách lô chỉ cấp theo `HARVESTS/View`, nên người có quyền lập/sửa hóa đơn hợp lệ mà thiếu quyền xem lô có thể không mở được form (suy luận). | `src/features/sales/pages/InvoiceFormPage.tsx:42`, `src/features/sales/pages/InvoiceFormPage.tsx:51`, BE `src/OMTS.Application/Features/Harvest/HarvestLotForSaleService.cs:26`, BE `src/OMTS.Api/Controllers/SalesInvoicesController.cs:41` |
| 06-3 | Vừa | Phiếu thu luôn cho bấm hóa đơn phân bổ, còn hóa đơn luôn cho mở đơn nếu có mã đơn. Các lối này có thể hiện với người thiếu quyền đọc hóa đơn hoặc đơn tương ứng, rồi bị gate hoặc backend từ chối (suy luận). | `src/features/finance/pages/CustomerPaymentDetailPage.tsx:112`, `src/features/sales/pages/InvoiceDetailPage.tsx:114`, BE `src/OMTS.Api/Controllers/SalesInvoicesController.cs:140`, BE `src/OMTS.Api/Controllers/SalesOrdersController.cs:42` |
| 06-4 | Vừa | Chi tiết đơn luôn tải và hiện khối kế hoạch thu hoạch. Người có `SALES_ORDERS/View` nhưng không có `HARVEST_PLANS/View` có thể mở đơn, nhưng khối kế hoạch hiện lỗi quyền thay vì ẩn hoặc giải thích (suy luận). | `src/features/sales/pages/SalesOrderDetailPage.tsx:71`, `src/features/sales/components/OrderHarvestPlans/OrderHarvestPlans.tsx:29`, BE `src/OMTS.Api/Controllers/HarvestPlansController.cs:24` |
| 06-5 | Vừa | Lỗi tải danh sách khiếu nại được đổi thành bản đồ rỗng để vẫn mở hóa đơn hoặc form. Màn có thể hiện lối gửi mới dù hóa đơn đang bị chặn và không báo nguồn tải lỗi (suy luận). | `src/features/sales/pages/MyInvoicesPage.tsx:51`, `src/features/sales/pages/MyInvoicesPage.tsx:115`, `src/features/claims/pages/ClaimFormPage.tsx:103` |
| 06-6 | Thấp | Tài liệu cũ gọi “Thanh toán” là một mục riêng trên trang chủ. Trong menu thương lái, `myInvoices` đứng trước `payment` và cả hai cùng hướng tới `/account/invoices`, nên `roleMenu` giữ mục Hóa đơn của tôi. | `docs/owner-features.md:144`, `src/constants/roles.ts:31`, `src/constants/features.ts:287`, `src/constants/features.ts:289`, `src/features/dashboard/utils/roleMenu.ts:17` |
