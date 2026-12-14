# 04. Mua hàng và vật tư

## Tóm tắt

Khu Mua hàng theo dõi nhà cung cấp, phiếu nhập và trả hàng, các khoản trả tiền và công nợ. Danh mục vật tư cấp dữ liệu cho phiếu nhập và xuất dùng, còn chi phí bè dẫn sang lịch sử vật tư của từng bè. Cột API đối chiếu với backend `origin/develop` (`e02c0317`). Các quyền trong cột “Ai mở được” phân biệt quyền hiện mục và quyền hành động tại màn hoặc backend.

## Bảng màn hình

| Màn | Đường dẫn | Tệp trang | Ai mở được | Làm được gì | API | Đi tới |
|---|---|---|---|---|---|---|
| Nhà cung cấp | `/manage/suppliers` | `src/features/purchasing/pages/SuppliersPage.tsx` | Menu cho Chủ HTX hoặc `SUPPLIERS`. API đọc cần `SUPPLIERS/View`. | Tìm, lọc đang dùng/ngừng dùng, mở hồ sơ. | `GET /api/suppliers` | Thêm, chi tiết, công nợ |
| Thêm nhà cung cấp | `/manage/suppliers/new` | `src/features/purchasing/pages/SupplierFormPage.tsx` | Có phiên và lối vào từ danh sách. API lưu cần `SUPPLIERS/Create`. | Nhập tên, loại, điện thoại và liên hệ. | `POST /api/suppliers` | Hồ sơ mới |
| Chi tiết nhà cung cấp | `/manage/suppliers/:id` | `src/features/purchasing/pages/SupplierDetailPage.tsx` | API đọc cần `SUPPLIERS/View`. Sửa, đổi trạng thái và chứng nhận cần quyền sửa trên backend. | Xem hồ sơ và phiếu nhập, thêm/gỡ ảnh chứng nhận, mở PDF có sẵn, ngừng dùng hoặc dùng lại. | `GET /api/suppliers/{id}`, `POST /api/suppliers/{id}/discontinue`, `POST /api/suppliers/{id}/reactivate`, `POST /api/suppliers/{id}/certificates`, `DELETE /api/suppliers/{id}/certificates/{index}` | Sửa, phiếu nhập, công nợ nếu menu cho phép |
| Sửa nhà cung cấp | `/manage/suppliers/:id/edit` | `src/features/purchasing/pages/SupplierFormPage.tsx` | Có phiên và lối vào từ chi tiết. API lưu cần `SUPPLIERS/Edit`. | Sửa hồ sơ từ dữ liệu hiện tại. | `GET /api/suppliers/{id}`, `PUT /api/suppliers/{id}` | Hồ sơ cập nhật |
| Công nợ nhà cung cấp | `/manage/supplier-debts` | `src/features/purchasing/pages/SupplierDebtsPage.tsx` | Menu `supplierPayments` cho Chủ HTX hoặc `SUPPLIER_PAYMENTS`. API cần `SUPPLIER_PAYMENTS/View`. | Tìm nhà, xem tổng nợ và nhà đã được trả trước, tải thêm. | `GET /api/supplier-debts` | Chi tiết công nợ hoặc danh sách trả tiền |
| Chi tiết công nợ | `/manage/supplier-debts/:id` | `src/features/purchasing/pages/SupplierDebtPage.tsx` | API cần `SUPPLIER_PAYMENTS/View`. Nút ghi trả cần `SUPPLIER_PAYMENTS/Create`. | Xem nợ, phiếu còn nợ và sao kê theo kỳ. Ghi khoản trả cho nhà cung cấp. | `GET /api/supplier-debts/{supplierId}`, `GET /api/supplier-debts/{supplierId}/statement`, `POST /api/supplier-payments` | Hồ sơ nhà cung cấp nếu có quyền, chi tiết phiếu nhập hoặc cập nhật tại chỗ |
| Phiếu nhập | `/manage/purchases` | `src/features/purchasing/pages/PurchasesPage.tsx` | Menu cho Chủ HTX hoặc `PURCHASE_RECEIPTS`. API đọc cần `PURCHASE_RECEIPTS/View`. | Lọc nháp, hoàn tất, đã hủy hoặc tất cả. Tải thêm và xem số còn trả. | `GET /api/purchase-receipts` | Lập phiếu, chi tiết |
| Lập phiếu nhập | `/manage/purchases/new` | `src/features/purchasing/pages/PurchaseFormPage.tsx` | Có phiên, lối vào từ danh sách. Cần đọc nhà cung cấp/danh mục và `PURCHASE_RECEIPTS/Create` để lưu. | Chọn nhà, vật tư hoặc giống, số lượng, giá, giảm giá, VAT. Lưu nháp hoặc hoàn tất. | `GET /api/suppliers`, `GET /api/farming-input-items`, `POST /api/purchase-receipts` | Chi tiết phiếu |
| Chi tiết phiếu nhập | `/manage/purchases/:id` | `src/features/purchasing/pages/PurchaseDetailPage.tsx` | `PURCHASE_RECEIPTS/View`. Nút theo trạng thái phiếu và quyền Create/Edit/Delete hoặc `SUPPLIER_PAYMENTS/Create`. | Xem dòng hàng, công nợ, các lần trả và trả hàng. Hoàn tất, xóa nháp, xem trước/hủy hoặc ghi trả tiền. | `GET /api/purchase-receipts/{id}`, `GET /api/purchase-receipts/{id}/payments`, `POST /api/purchase-receipts/{id}/complete`, `DELETE /api/purchase-receipts/{id}`, `GET /api/purchase-receipts/{id}/cancel-preview`, `POST /api/purchase-receipts/{id}/cancel`, `POST /api/supplier-payments` | Sửa, trả hàng, chi tiết công nợ hoặc danh sách |
| Trả hàng | `/manage/purchases/:id/return` | `src/features/purchasing/pages/PurchaseReturnPage.tsx` | Từ phiếu hoàn tất có lượng trả được. Nút cần `PURCHASE_RECEIPTS/Create`. Tải phiếu cần `View`. | Chọn lượng trả theo dòng, ngày và lý do. Xác nhận bổ sung nếu máy chủ yêu cầu. | `GET /api/purchase-receipts/{id}`, `POST /api/purchase-returns` | Về phiếu nhập |
| Sửa phiếu nhập | `/manage/purchases/:id/edit` | `src/features/purchasing/pages/PurchaseFormPage.tsx` | Nút chi tiết cần `PURCHASE_RECEIPTS/Edit`. Mobile chỉ mở form cho phiếu nháp. | Chỉnh thông tin hoặc dòng hàng, lưu nháp hoặc hoàn tất. | `GET /api/suppliers`, `GET /api/farming-input-items`, `GET /api/purchase-receipts/{id}`, `PUT /api/purchase-receipts/{id}` | Chi tiết phiếu |
| Các lần trả tiền | `/manage/supplier-payments` | `src/features/purchasing/pages/SupplierPaymentsPage.tsx` | `SUPPLIER_PAYMENTS/View` theo backend. Lối vào từ công nợ và một số thông báo. | Xem các khoản trả, hoàn trả và trạng thái hủy. | `GET /api/supplier-payments` | Danh sách công nợ hoặc công nợ của nhà tương ứng |
| Danh mục vật tư | `/manage/input-items` | `src/features/purchasing/pages/InputItemsPage.tsx` | Menu `inputItems` cho Chủ HTX. Backend kiểm quyền từng thao tác. | Lọc theo nhóm, thêm/sửa, ngừng/dùng lại. Với con giống, chọn loại hàu từ danh sách sản phẩm. | `GET /api/farming-input-items`, `POST /api/farming-input-items`, `PUT /api/farming-input-items/{id}`, `POST /api/farming-input-items/{id}/discontinue`, `POST /api/farming-input-items/{id}/reactivate`, `GET /api/products` | Thêm/sửa ngay trên màn |
| Phiếu xuất dùng | `/manage/input-uses` | `src/features/purchasing/pages/InputUsesPage.tsx` | Menu cho Chủ HTX hoặc `INPUT_ISSUES`. Nút lập cần `Create`. | Lọc phiếu, xem trạng thái và mở chi tiết. | `GET /api/input-issues` | Lập phiếu hoặc chi tiết |
| Lập phiếu xuất dùng | `/manage/input-uses/new` | `src/features/purchasing/pages/InputUseFormPage.tsx` | Vùng hiện trong form cần `INPUT_ISSUES/Create`. | Chọn nơi nhận, loại xuất, người nhận, dòng vật tư và số lượng. Chọn lô khi xuất giống. Lưu kèm hoàn thành. | `GET /api/zones/lookup`, `GET /api/zones/{zoneId}/rafts`, `GET /api/farming-input-items`, `GET /api/input-issue-types`, `GET /api/input-issues/receivers`, `GET /api/farming-input-items/{id}/seed-lots`, `POST /api/input-issues` | Chi tiết phiếu xuất |
| Chi tiết phiếu xuất | `/manage/input-uses/:id` | `src/features/purchasing/pages/InputUseDetailPage.tsx` | Quyền đọc theo backend. Nút hoàn thành cần `Edit`, xóa hoặc hủy cần `Delete` theo vùng. | Xem dòng hàng và trạng thái. Hoàn thành hoặc xóa phiếu tạm, hủy phiếu hoàn thành. | `GET /api/input-issues/{id}`, `POST /api/input-issues/{id}/complete`, `DELETE /api/input-issues/{id}`, `POST /api/input-issues/{id}/cancel` | Cùng màn hoặc danh sách |
| Chi phí vật tư bè | `/manage/raft-costs` | `src/features/purchasing/pages/RaftCostsPage.tsx` | Menu `raftMaterials` cho Chủ HTX trong nhóm Vùng nuôi. API cần `PURCHASE_RECEIPTS/View`. | Xem tổng chi phí theo kỳ server trả, nhóm theo vùng/bè, cảnh báo vật tư chưa có giá. | `GET /api/purchase-receipts/raft-material-costs` | Lịch sử vật tư của bè tại `/manage/rafts/:raftId/material-usages` |

## Luồng

### 1. Duy trì nhà cung cấp và danh mục vật tư

**Tác nhân:** Chủ HTX, người có quyền nhà cung cấp tương ứng. **Điểm vào:** Nhà cung cấp hoặc Danh mục vật tư.

1. Nhà cung cấp → `GET /api/suppliers` → chọn hồ sơ hoặc thêm. Form → `POST /api/suppliers` hoặc `PUT /api/suppliers/{id}` → hồ sơ cập nhật. Chi tiết có thể ngừng/dùng lại và thêm/gỡ chứng nhận. Nhà ngừng dùng không còn trong danh sách chọn của phiếu nhập mới.
2. Danh mục → `GET /api/farming-input-items` → thêm/sửa trên bảng nổi bằng `POST` hoặc `PUT`. Nhóm con giống tải sản phẩm đang dùng và lưu loại hàu tương ứng. Ngừng/dùng lại cập nhật trạng thái. Lỗi lưu hoặc tệp giữ trên màn để xử lý. Nguồn: `src/features/purchasing/pages/SupplierFormPage.tsx`, `src/features/purchasing/pages/SupplierDetailPage.tsx`, `src/features/purchasing/components/SupplierCertificates/SupplierCertificates.tsx`, `src/features/purchasing/pages/InputItemsPage.tsx`.

```mermaid
flowchart TD
    A[Mua hàng] --> S[Nhà cung cấp]
    A --> I[Danh mục vật tư]
    S -->|Tạo hoặc sửa| P[Lưu hồ sơ]
    S -->|Chứng nhận hoặc trạng thái| Q[Cập nhật hồ sơ]
    I -->|Tạo hoặc sửa| R[Lưu vật tư hoặc con giống]
    I -->|Ngừng hoặc dùng lại| T[Đổi trạng thái]
```

### 2. Lập, hoàn tất hoặc hủy phiếu nhập

**Tác nhân:** Chủ HTX hoặc người có quyền tạo/sửa/xóa phiếu nhập. **Điểm vào:** danh sách Phiếu nhập.

1. Lập phiếu → tải nhà cung cấp và vật tư đang dùng → chọn nhà, thêm dòng, số lượng, đơn giá và thuế theo loại. Form tách phiếu giống và phiếu vật tư. Lưu bằng `POST /api/purchase-receipts` với lựa chọn nháp hoặc hoàn tất.
2. Phiếu nháp → sửa bằng `PUT /api/purchase-receipts/{id}`, hoàn tất tại chi tiết bằng `POST /api/purchase-receipts/{id}/complete`, hoặc xóa nháp. Phiếu hoàn tất có thể ghi trả tiền hoặc lập phiếu trả hàng khi đủ quyền và điều kiện.
3. Hủy phiếu hoàn tất → `GET /api/purchase-receipts/{id}/cancel-preview` → xác nhận lý do và gửi `POST /api/purchase-receipts/{id}/cancel` nếu được hủy. Máy chủ trả phiếu đã hủy, hoặc chặn và nêu lý do. Lỗi xác thực dữ liệu giữ người dùng ở form. Nguồn: `src/features/purchasing/pages/PurchaseFormPage.tsx`, `src/features/purchasing/pages/PurchaseDetailPage.tsx`.

```mermaid
flowchart TD
    A[Lập phiếu nhập] -->|Lưu nháp| B[Phiếu nháp]
    A -->|Hoàn tất| C[Phiếu hoàn tất]
    B -->|Sửa| B
    B -->|Hoàn tất| C
    B -->|Xóa| D[Về danh sách]
    C -->|Hủy| E[Xem trước tác động]
    E -->|Được phép và xác nhận| F[Phiếu đã hủy]
    E -->|Bị chặn| G[Hiện lý do]
    C -->|Trả hàng hoặc ghi trả tiền| H[Mở thao tác tiếp theo]
```

### 3. Trả hàng nhà cung cấp

**Tác nhân:** người có quyền tạo phiếu trả. **Điểm vào:** nút Trả hàng của phiếu nhập hoàn tất có số lượng còn trả được.

1. Chi tiết → Trả hàng → `GET /api/purchase-receipts/{id}` → chọn số lượng trả theo dòng, ngày và lý do.
2. Gửi `POST /api/purchase-returns` với `complete: true`. Nếu máy chủ trả xác nhận `ownerApproved`, màn hỏi lại trước khi gửi tiếp.
3. Thành công → về chi tiết phiếu nhập, nơi có các lần trả. Lượng không hợp lệ hoặc lỗi trả hàng hiện trong form. Nguồn: `src/features/purchasing/pages/PurchaseDetailPage.tsx`, `src/features/purchasing/pages/PurchaseReturnPage.tsx`, `src/features/purchasing/services/purchasingService.ts`.

```mermaid
flowchart TD
    A[Phiếu nhập hoàn tất] --> B[Chọn dòng, lượng trả và lý do]
    B --> C[Gửi phiếu trả hàng]
    C -->|Cần xác nhận| D[Hỏi đã được Chủ HTX đồng ý]
    D -->|Xác nhận| C
    C -->|Thành công| E[Về chi tiết phiếu nhập]
    C -->|Lỗi| B
```

### 4. Xem công nợ và ghi trả tiền

**Tác nhân:** Chủ HTX hoặc người có quyền `SUPPLIER_PAYMENTS` tương ứng. **Điểm vào:** Công nợ nhà cung cấp hoặc chi tiết phiếu nhập còn phải trả.

1. Mở công nợ → `GET /api/supplier-debts` → chọn nhà → tải chi tiết và sao kê. Đổi kỳ chỉ tải lại sao kê. Từ phiếu nhập, có thể ghi trả tiền trực tiếp cho phiếu còn nợ.
2. Ghi trả tiền → nhập số tiền, ngày, phương thức và mã giao dịch nếu chuyển khoản → `POST /api/supplier-payments`. Ghi từ phiếu thì phân bổ tối đa số còn nợ của phiếu. Nếu trả trước hoặc trùng mã ngân hàng, app hỏi xác nhận và dùng lại khóa chống ghi trùng khi gửi tiếp.
3. Thành công → cập nhật phiếu hoặc tải lại công nợ và sao kê. Mục Các lần trả tiền đọc khoản đã ghi bằng `GET /api/supplier-payments`. Lỗi giữ bảng nhập liệu. Nguồn: `src/features/purchasing/pages/SupplierDebtPage.tsx`, `src/features/purchasing/pages/SupplierPaymentsPage.tsx`, `src/features/purchasing/pages/PurchaseDetailPage.tsx`, `src/features/purchasing/components/SupplierPaymentSheet/SupplierPaymentSheet.tsx`.

```mermaid
flowchart TD
    A[Chi tiết công nợ] --> C[Ghi trả tiền]
    B[Phiếu nhập còn nợ] --> C
    C --> D[Gửi khoản trả]
    D -->|Trả trước hoặc trùng mã| E[Hỏi xác nhận]
    E -->|Đồng ý| D
    D -->|Thành công| F[Cập nhật nợ, sao kê hoặc phiếu]
    D -->|Lỗi| C
```

### 5. Xuất dùng vật tư và theo dõi chi phí bè

**Tác nhân:** Chủ HTX hoặc người có quyền xuất dùng tại vùng. **Điểm vào:** Xuất dùng vật tư hoặc Chi phí vật tư bè.

1. Danh sách xuất dùng → `GET /api/input-issues` → lập phiếu nếu có `Create`. Chọn vùng được cấp quyền, loại xuất, nơi nhận, người nhận và dòng hàng. Con giống cần chọn lô nguồn. Form kiểm tra số lượng và điều kiện bè.
2. Lưu → `POST /api/input-issues` với `complete: true` → chi tiết phiếu hoàn thành. Phiếu tạm có sẵn có thể hoàn thành hoặc xóa theo quyền. Phiếu hoàn thành có thể hủy với lý do. Lỗi tồn hoặc trạng thái được báo tại màn.
3. Ở Chi phí vật tư bè → `GET /api/purchase-receipts/raft-material-costs` → tổng theo bè và vùng, dấu vật tư chưa có giá. Chọn bè → lịch sử sử dụng vật tư ở khu Vùng nuôi. Nguồn: `src/features/purchasing/pages/InputUseFormPage.tsx`, `src/features/purchasing/pages/InputUseDetailPage.tsx`, `src/features/purchasing/pages/RaftCostsPage.tsx`.

```mermaid
flowchart TD
    A[Phiếu xuất dùng] -->|Lập mới| B[Chọn nơi nhận và dòng hàng]
    B -->|Lưu đủ điều kiện| C[Phiếu hoàn thành]
    B -->|Lỗi tồn hoặc điều kiện| D[Hiện lỗi tại form]
    A -->|Mở phiếu tạm| E[Hoàn thành hoặc xóa]
    E -->|Hoàn thành| C
    C -->|Hủy có lý do| F[Phiếu đã hủy]
    G[Chi phí vật tư bè] --> H[Lịch sử vật tư của bè]
```

## Chỗ hở

| # | Mức | Mô tả | Bằng chứng (tệp:dòng) |
|---|---|---|---|
| 04-1 | Vừa | Danh sách nhà cung cấp hiện nút thêm và chi tiết hiện sửa, đổi trạng thái khi có dữ liệu. Người chỉ có `SUPPLIERS/View` có thể đi tới thao tác mà backend yêu cầu `Create` hoặc `Edit` (suy luận). | `src/features/purchasing/pages/SuppliersPage.tsx:37`, `src/features/purchasing/pages/SupplierDetailPage.tsx:47`, `src/features/purchasing/pages/SupplierDetailPage.tsx:79`, BE `src/OMTS.Api/Controllers/SuppliersController.cs:71`, BE `src/OMTS.Api/Controllers/SuppliersController.cs:77`, BE `src/OMTS.Api/Controllers/SuppliersController.cs:83` |
| 04-2 | Vừa | Phiếu nhập hiện nút lập cho người đọc được danh sách mà không kiểm `Create`. Người có quyền đọc nhưng thiếu quyền tạo có thể nhập xong rồi bị từ chối khi lưu (suy luận). | `src/features/purchasing/pages/PurchasesPage.tsx:58`, `src/features/purchasing/pages/PurchaseFormPage.tsx:190`, BE `src/OMTS.Api/Controllers/PurchaseReceiptsController.cs:82` |
| 04-3 | Vừa | Từ Nhà cung cấp, nút Công nợ ở danh sách hiện cả khi người dùng chỉ có quyền xem nhà cung cấp. Backend công nợ yêu cầu `SUPPLIER_PAYMENTS/View`, nên lối vào có thể đưa tới lỗi quyền (suy luận). | `src/features/purchasing/pages/SuppliersPage.tsx:42`, `src/utils/featureAccess.ts:48`, BE `src/OMTS.Api/Controllers/SupplierDebtsController.cs:22` |
| 04-4 | Thấp | Tài liệu cũ ghi hai đường công nợ dưới `/api/suppliers`. Service hiện gọi `/api/supplier-debts` và `/api/supplier-debts/{supplierId}`. | `docs/owner-features.md:32`, `src/features/purchasing/services/purchasingService.ts:61`, `src/features/purchasing/services/purchasingService.ts:66` |
| 04-5 | Thấp | Tài liệu cũ dẫn nhánh trả hàng theo phiếu nhập. Màn hiện gửi qua `POST /api/purchase-returns`. Cả hai route có ở backend đối chiếu. | `docs/owner-features.md:51`, `src/features/purchasing/services/purchasingService.ts:150`, BE `src/OMTS.Api/Controllers/PurchaseReceiptsController.cs:132`, BE `src/OMTS.Api/Controllers/PurchaseReceiptsController.cs:163` |
