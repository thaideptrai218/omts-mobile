# Lỗi 415 khi bắt đầu chu kỳ nuôi và đợt rà hợp đồng API với backend `develop` (09/12/2026)

## Vấn đề

Tối 08/12, chủ dự án thử lại app và gặp nhiều lỗi API. Lỗi rõ nhất: lập kế hoạch xuống giống thì máy chủ trả **415**.
Yêu cầu hôm sau: tìm nguyên nhân, rà lại toàn bộ app, rồi sửa theo hướng đã đề xuất.

## Khái niệm: 415 Unsupported Media Type

- Máy chủ trả 415 khi **kiểu nội dung** (`Content-Type`) của request không phải kiểu action chấp nhận. Lỗi này xảy ra trước
  bước kiểm tra dữ liệu, nên ProblemDetails không có mã MSG nào, app chỉ thấy câu lỗi chung.
- Với ASP.NET Core `[ApiController]`:
  - Action có `[Consumes("multipart/form-data")]` hoặc `[FromForm]` sẽ từ chối JSON.
  - Action có tham số kiểu phức (tự hiểu là `[FromBody]`) sẽ từ chối request không có `Content-Type: application/json`.
  - Riêng tham số `[FromBody]` có thể null thì request không có body vẫn qua, nên `POST` không body không phải lúc nào cũng hỏng.
- `httpClient.ts` của mobile tách ba trường hợp:
  - `body` gửi JSON kèm `Content-Type: application/json`.
  - `form` gửi `FormData`; trình duyệt tự đặt `multipart/form-data` kèm boundary.
  - Không có cả hai thì không gửi body và không có `Content-Type`.

## Nguyên nhân

- `startCycle` (`src/features/farming/services/cultivationService.ts`) gửi JSON tới `POST /api/rafts/{raftId}/cultivation-cycles`.
- Ở bản v2 (13/11/2026), backend đổi action này sang multipart để nhận kèm ảnh của kế hoạch chu kỳ, nên JSON bị trả 415.
- Bản v2 đổi luôn cả hợp đồng:
  - `productId` (loại hàu) và `targetYieldKg` là bắt buộc.
  - `note` và 0 đến 3 `photos` không bắt buộc.
  - `expectedHarvestDate` bị bỏ.
- Mobile không theo kịp vì mỗi bên một repo, và không có gì kiểm hợp đồng giữa hai bên. Lỗi chỉ lộ ra khi bấm thử đúng màn đó.

## Lỗi trong lúc chẩn đoán

- **Đọc nhầm nhánh.** Thư mục backend trên máy đang ở một nhánh feature khác `develop`. Lần đầu tôi đọc `CyclePlanForm.cs` ở đó và
  báo sai rằng bắt buộc chọn lô ươm và 1 đến 3 ảnh.
  - Cách đúng: `git fetch`, rồi lấy mã từ `origin/develop` (`git archive origin/develop src | tar -x -C <thư mục tạm>`).
  - Kiểm tra staging đang chạy commit nào: `gh run list --workflow cd-staging.yml --repo thaideptrai218/omts-backend`. Lần chạy
    lúc 18:00 ngày 08/12 là `develop` mới nhất.
- **Không gọi thử được staging.** Mật khẩu demo trong `.env.development.local` bị staging trả 401 MSG-ACCOUNT-05 cho cả bốn tài
  khoản demo. Đợt rà vì vậy chỉ so mã hai bên, chưa gọi thật.

## Cách rà

- Sáu agent chạy song song, mỗi agent một nhóm service.
- Với từng lời gọi (khoảng 350), so với controller, form và DTO của `develop` theo năm điểm:
  - route và phương thức;
  - kiểu nội dung;
  - các trường gửi lên;
  - các trường màn hình đọc;
  - bước nghiệp vụ mới mà mobile chưa có.

Kết quả:
- Chỉ có **một lỗi 415** (bắt đầu chu kỳ) và không có lỗi 404 nào.
- Phần lớn lỗi còn lại là 400 hoặc 409, do backend thêm trường hay bước mới, và một số trường hợp **mất dữ liệu không báo**: mobile
  gửi thiếu trường, mà backend ghi đè toàn bộ.

## Đã sửa

**Bắt đầu và sửa chu kỳ**
- Bắt đầu chu kỳ gửi multipart: chọn loại hàu, sản lượng mục tiêu bắt buộc, có ghi chú và ảnh; bỏ ngày thu dự kiến.
- Sửa chu kỳ đi theo đường của chu kỳ có loại hàu.

**Thả giống**
- Chọn luống theo `seedableLaneNumbers`, có ô "% luống đạt", gửi `lanePercents`.
- Kế hoạch có đợt ươm nguồn thì ẩn ô chọn lô giống.
- Thả giống từ kế hoạch đi qua `POST /api/rafts/{raftId}/seeding-records`, nên mở được chu kỳ khi bè chưa có.
- "Đánh dấu thả giống xong" gửi `confirmEmpty`. Khi máy chủ báo MSG-LABOR-37 (còn người chưa chấm công ra), Chủ HTX nhập lý do
  để cho kết thúc.

**Thu hoạch**
- Chốt kế hoạch thu hoạch thiếu người: hỏi lại rồi gửi `confirmShort`.
- Ghi thu hoạch: luống chưa thu hết bắt buộc nhập % đã thu (`lanePercents`), như PR #124 của web.

**Kế hoạch ngày làm**
- Thả giống: chọn đợt ươm nguồn và số lượng từ `seeding-options`.
- Ươm giống: chọn bắt đầu, chăm sóc hoặc hoàn tất, cùng nguồn tương ứng.
- Thêm loại "Khác".

**Mua hàng**
- Con giống phải chọn loại hàu, và giữ số ngày trưởng thành.
- Phiếu nhập giữ vùng, bè và VAT của từng dòng; không cho trộn giống với vật tư.
- Không cho xuất giống hay vật tư cho bè đang có chu kỳ mở.

**Nhân viên**
- Đổi loại nhân viên thì có ngày áp dụng.
- Số điện thoại bắt buộc; giữ mã tỉnh và xã khi sửa.

**Khách hàng, tài chính, vùng nuôi**
- Tài khoản nhận tiền của HTX chọn từ sổ quỹ (`cashAccountId`).
- Khách hàng giữ đủ thông tin hóa đơn điện tử; CCCD đổi thành mã số thuế cá nhân trong phần "Thông tin xuất hóa đơn".
- Mã số thuế đúng dạng `^\d{10}(-\d{3})?$`.
- Ngưỡng nước có cả nhiệt độ; mỗi cặp phải nhập đủ cả hai đầu hoặc để trống cả hai.
- Bè nhập chiều dài và chiều rộng bằng số.
- Giấy phép đọc trường `zone`; ảnh được thu nhỏ trước khi gửi.

**Chữ và nhãn**
- Câu tiếng Việt cho khoảng 20 mã MSG còn thiếu và cho các lý do mà máy chủ đã viết sẵn câu tiếng Việt.
- Nhãn trạng thái "Đã đặt hàng" (3206) và vai trò "Nhân viên".
- Thông báo MSG-DEBT-03 có phần các khoản thu đã cấn trừ.
- Số phiếu nhập nháp trên trang chủ đếm trong 5 năm.

## Quyết định thêm ngày 09/12/2026

- **Bỏ `deviceId`.** Chủ dự án thấy đăng xuất rồi vào lại vẫn bình thường, nên không gửi.
- **Hai bước của ngày làm giữ riêng, đổi tên:**
  - "Chốt lịch" thành **"Chốt người"**, "Mở lại lịch" thành **"Bỏ chốt người"**.
  - "Mở mã vào ca" thành **"Bắt đầu ngày làm (mở mã vào ca)"**.
  - Máy chủ vẫn viết "chốt lịch" trong câu tiếng Việt của nó, nên `lockStepWording` (`src/utils/errorText.ts`) đổi chữ trước khi hiện,
    cả trong lỗi lẫn trong thông báo kế hoạch ngày làm.
- **Kế hoạch ngày làm "Việc khác"** (cần vùng và loại việc, bè không bắt buộc) và **chọn ca làm việc** khi lập kế hoạch: chọn ca thì
  giờ bắt đầu và kết thúc tự điền theo ca.
- **Làm tròn công theo từng ngày, một ca 3 giờ, lẻ từ nửa ca trở lên tính thêm một ca** (7 giờ 30 phút là 3 công, 7 giờ là 2 công,
  dưới 1 giờ 30 phút là 0 công).
  - Backend đổi giờ ra công theo "bảng quy đổi" của Cài đặt chấm công. Bảng mặc định là làm tròn xuống nửa công, nên không cần sửa backend.
  - Màn Cài đặt chấm công trên mobile có thêm bảng này và nút "Điền bảng tròn theo ca" (`src/features/workforce/utils/attendanceTiers.ts`).
  - Chủ HTX phải tự lưu bảng, chọn ngày áp dụng sau kỳ lương cuối đã chốt.
  - Chủ dự án chốt giữ cách này (10/12/2026), không sửa bảng mặc định của backend. Mỗi bản cài đặt đã lưu (staging có hai bản
    do dữ liệu demo tạo) đều chép sẵn bảng của nó, nên đổi bảng mặc định trong code không làm đổi ngày nào sau bản lưu đầu tiên.
  - Backend làm tròn riêng từng loại việc trong ngày (`JobHours`, vì mỗi loại việc một đơn giá). Hai buổi cùng loại việc thì cộng
    giờ trước rồi mới làm tròn. Chủ dự án chốt giữ như vậy (10/12/2026).
- **Lao động thời vụ không bắt chọn vùng**, khớp backend.
- **"Phải trả" trên phiếu nhập** bằng tiền hàng − giảm giá + thuế GTGT, theo cách tính của backend (`receiptMoney.ts`).
- **Trang chủ của Chủ HTX** có thêm khiếu nại chất lượng và yêu cầu của nhân viên đang chờ. Số đơn chờ phản hồi tính cả trạng thái 3205.
- **Bỏ các bước nhận, bàn giao và hoàn thành kế hoạch thu hoạch bằng tay**, vì máy chủ trả 409 `HARVEST_PLAN_AUTOMATIC`.

## Backend mới nhất (09/12/2026, sau PR #223 đến #228)

Bản backend dùng để rà ở trên chụp trước sáu PR chiều 09/12. Đối chiếu lại:

- **Quản lý vùng chỉ còn xem nhân viên** (#224): nút "Thêm nhân viên" chỉ hiện với ai có quyền tạo `LABOR_WORKERS`.
  Nút sửa ở màn chi tiết đã theo `canMaintain` của máy chủ. Các trường cá nhân, ngân hàng đã cho phép null.
- **Quản lý vùng chọn sản phẩm theo tên** (#224): `GET api/products` vẫn trả cùng dạng (không giá, không tồn), nên chọn loại hàu khi bắt đầu chu kỳ
  vẫn chạy. Mobile không có màn danh mục sản phẩm.
- **Hoàn tất ươm cần kế hoạch** (#224): mobile chỉ hoàn tất ươm qua kế hoạch ngày làm; `PLAN_REQUIRED` đã có câu tiếng Việt.
- **Mã lỗi khi gửi hóa đơn không được** (#227): sau "Kết thúc bán", màn hóa đơn báo đã gửi, đang gửi hay chưa gửi được và lý do, như web
  (`invoiceSendText.ts`), có nút "Gửi lại" (`POST api/sales-invoices/{id}/resend`) khi lỗi do dịch vụ gửi tin.
- Các thay đổi khác chỉ thêm trường (`weighedKg` của báo cáo sản lượng, `allocatedPayments` và lý do trả hàng trên hóa đơn) hoặc đổi cách tính
  phía máy chủ, không làm vỡ màn nào.

## Rà lần cuối bằng script (10/12/2026)

Backend `origin/develop` không có PR mới sau #228; PR #229 qua hết CI, đang chờ merge.
Lần này so bằng script thay vì đọc tay từng file, để không sót lời gọi nào:

- **Đường dẫn và phương thức.** Lấy 305 lời gọi `api(...)` trong `src/features/*/services` và 656 route của các controller backend.
  Lời gọi nào cũng có route cùng phương thức.
- **Tham số query và body gửi lên.** So tên tham số với chữ ký action hoặc lớp `[FromQuery]`, so trường của body với record `...Request`.
  So cả kiểu: số với số, chữ với chữ, giá trị enum với enum C#. Không có tham số nào bị bỏ qua, không thiếu trường bắt buộc.
- **Dữ liệu trả về.** So model của mobile với kiểu trong `[ProducesResponseType<T>]`, đi sâu vào các kiểu lồng nhau.
  Năm action không có chú thích thì so với kiểu trả về của service.
- **Mã trạng thái, mã quyền, loại thông báo.** Mọi số trạng thái mobile dùng đều có trong `StatusIds` và đúng nghĩa.
  Mọi mã quyền đều có trong `PermissionFunctions`. Mọi loại trong `NotificationTypes` đều có trong `KINDS`.
- **Mã lỗi.** Mobile đọc `legacyCode` trước rồi mới tới `code`. Các mã mới không kèm mã cũ phần lớn là thông báo hoặc câu hỏi xác nhận, không phải lỗi.
  Các câu hỏi xác nhận mà mobile có thể gặp (`wantsQrCode`, `confirmFlag: ownerApproved`, `confirmationField`) đều đã được trả lời.

Sửa thêm:

- `SupplierView.identityNumber` → `personalTaxId`. Backend đã đổi từ lâu (#113), trường cũ luôn là `undefined`; chưa màn nào hiện trường này.
- `PurchaseRequest.agreedPickupDate` và `CultivationLogView.cycleId` ghi thêm `| null` cho đúng backend. Các màn đã dùng `??` nên không đổi cách chạy.
- `MSG-ORIGIN-05` (mở trang truy xuất công khai quá nhiều lần, 429) có câu tiếng Việt. Trước đây hiện "Có lỗi xảy ra".

Script chỉ đọc mã nguồn nên vẫn có chỗ báo nhầm, mỗi cờ đều được kiểm lại bằng tay:

- Hằng số route ghép bằng `+`.
- Trùng tên kiểu ở hai feature, ví dụ `PaymentAllocationInput` của phiếu thu và phiếu chi.
- `| null` nằm bên trong object lồng.
- `ProducesResponseType` của `PUT api/me/profile` ghi `ProfileView`, nhưng thân trả về thật là `{ profile, message, messageCode }`.
  Sai ở chú thích backend, mobile đúng.

## Còn để lại

- **Lưu lô thu hoạch thì cho mọi người ra ca luôn.** Chủ dự án chọn sửa backend, PR #229 `fix/harvest-lot-ends-plan-shift`.
  - Lưu lô từ dòng kế hoạch thì ai còn trong ca ở chính kế hoạch đó được ghi ra ca trong cùng lần lưu.
  - Người chưa vào ca, người đang trong ca ở kế hoạch khác, ca quá 18 giờ hay kỳ lương đã chốt thì giữ nguyên.
  - Phải chờ PR được merge và chạy tay `cd-staging.yml` thì staging mới có. Câu nhắc trên màn điểm danh của kế hoạch thu hoạch đúng sau đó.
- **Mobile chưa có ô chọn tỉnh, xã.** Backend không bắt buộc tỉnh, xã. Mobile gửi ô địa chỉ làm số nhà, đường; tỉnh, xã đang có được giữ nguyên.
  Thiếu mã tỉnh, xã thì web sẽ hỏi chọn lại.

## Kiểm tra

- `npm run typecheck`, `npm run lint`: đạt.
- `npm test`: đạt, 358 test, có thêm test cho `lanePercents`, `errorText`, `notificationKinds`, `workPlanText`, `attendanceTiers`, `receiptMoney` và `invoiceSendText`.
- `npm run build`: đạt.
- Chưa chạy trên staging và chưa thử trong Zalo.

## Câu hỏi bảo vệ

- **Vì sao 415 không có mã MSG?**
  Máy chủ từ chối ở bước chọn bộ đọc nội dung, trước khi vào service, nên không có ProblemDetails của nghiệp vụ.
- **Làm sao biết backend nào là bản đang chạy?**
  Staging deploy từ `develop` bằng `cd-staging.yml`. So với `origin/develop`, không so với thư mục backend trên máy.
- **Vì sao mất dữ liệu mà không có lỗi?**
  Các lệnh `PUT` của backend thay toàn bộ bản ghi. Trường nào mobile không gửi thì bị ghi thành null hoặc giá trị mặc định.
  Vì vậy form phải gửi lại cả những trường nó không hiện.
- **Vì sao `lanePercents` là một trường JSON trong multipart?**
  Multipart chỉ có cặp tên và chuỗi. Một bảng "luống → %" được gói thành một chuỗi JSON `{"1":60}`, và máy chủ đọc bằng
  `FormNumbers.LanePercents`.
