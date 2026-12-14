# Kế hoạch: tổng quan chức năng và luồng của app mobile

Lập ngày 12/12/2026. Master: Claude, Developer: Codex (xem `D:\repo\OTMS\AI_ROLES.md`).

## Mục tiêu

Một bộ tài liệu trả lời bốn câu hỏi về Mini App:

1. App có những màn nào, ai mở được?
2. Mỗi màn làm được gì và gọi API nào?
3. Các luồng nghiệp vụ đi qua những màn, tác nhân và trạng thái nào?
4. Đọc code thấy những chỗ hở nào: luồng đứt, quyền lệch, API lệch, thiếu trạng thái?

Đợt này **không sửa code**. Danh sách chỗ hở là đầu vào cho các phiếu sửa sau, khi chủ dự án đã chọn mục cần sửa.

## Phạm vi đối chiếu

- **Mobile:** bản làm việc tại `D:\repo\OTMS\mobile\omts-mobile`, gồm `develop` (trùng `origin/develop`, commit `8431c27`)
  cộng các thay đổi chưa commit ngày 12/12/2026. Màn có tệp trang mới chưa commit (`git status` báo `??`) thì ghi "(mới, chưa commit)".
- **Backend:** `origin/develop` (commit `e02c0317`) của `D:\repo\OTMS\back-end\omts-backend`. Đọc bằng
  `git -C D:/repo/OTMS/back-end/omts-backend grep -n <mẫu> origin/develop -- src/OMTS.Api` và `git ... show origin/develop:<tệp>`.
  Không đọc bản checkout của backend vì đang có thay đổi dở.
- Đợt này không đối chiếu với SRS.

## Nguồn trong code

| Nội dung | Tệp |
|---|---|
| Route | `src/routes/AppRoutes.tsx`, `src/routes/*Routes.tsx` |
| Chức năng, quyền, vai trò | `src/constants/features.ts` (`FEATURES`), `src/utils/featureAccess.ts` (`FEATURE_ACCESS`), `src/constants/roles.ts` (`ROLES`), `src/hooks/useOpenFeature.ts` (`FEATURE_ROUTES`), `src/features/dashboard/utils/roleMenu.ts` |
| Điều hướng, phiên | `src/layouts/MainLayout.tsx`, `src/components/BottomNav/`, `src/utils/scanTargets.ts`, `src/utils/launchPath.ts`, `src/features/auth/components/SessionGuard/` |
| Thông báo, lỗi | `src/features/notifications/utils/notificationKinds.ts` (`KINDS`), `src/utils/errorText.ts` (`SERVER_TEXT`) |
| API | `src/services/httpClient.ts`, `src/features/*/services/*.ts` |
| Backend | `src/OMTS.Api/Controllers/**` (`[Route]`, `[Http*]`, `[RequirePermission]`), `NotificationTypes`, các mã `MSGxx` |

## Đầu ra: thư mục `docs/overview/`

| Tệp | Nội dung | Đợt |
|---|---|---|
| `README.md` | Mục lục, phạm vi, ký hiệu, ma trận vai trò × chức năng (Chủ HTX, Quản lý vùng, Nhân viên, Thương lái, Quản trị, người chưa liên kết) | 3 |
| `01-vao-app-va-dieu-huong.md` | Mở app, truy xuất công khai, liên kết tài khoản, yêu cầu làm thương lái, đăng nhập demo khi dev, `SessionGuard`, trang chủ theo vai trò, `/menu/:group`, thanh dưới, Quét mã, thông báo, trang Tài khoản (hồ sơ, tùy chọn thông báo, cỡ chữ, điều khoản, xóa dữ liệu), `/dev/payment-sandbox` | 1 |
| `02-to-chuc.md` | Nhân viên, tài khoản, vai trò, hồ sơ HTX, duyệt thương lái, báo cáo sản lượng, lịch sử thao tác | 1 |
| `03-nhan-cong.md` | Kế hoạch ngày làm, lời mời làm việc, chấm công bằng QR, công việc của tôi, nghỉ phép, cài đặt chấm công | 1 |
| `04-mua-hang-va-vat-tu.md` | Nhà cung cấp, phiếu nhập, trả hàng, trả tiền và công nợ nhà cung cấp, danh mục vật tư, xuất dùng, chi phí bè | 1 |
| `05-vung-nuoi-va-nuoi-trong.md` | Vùng, bè, hàng và luống, giấy tờ, lô giống, ươm giống, thả giống, chu kỳ, nhật ký nuôi, chỉ số nước, vật tư đã dùng, xuất hủy hàu, cài đặt thu hoạch, sửa truy xuất, truy vết lô | 2 |
| `06-ban-hang-va-thu-tien.md` | Yêu cầu mua, đơn đặt hàng, kế hoạch thu hoạch, ghi nhận thu, lô thu hoạch, cân tại cảng, hóa đơn, thanh toán, phiếu thu, tiền chờ xác nhận, hoàn tiền, công nợ, khách hàng, khiếu nại, sản phẩm bán; các màn `/account/*` của thương lái | 3 |
| `90-cho-ho.md` | Gộp chỗ hở của mọi tệp, xếp theo mức | 3 |

## Mẫu cho mỗi tệp khu vực (01 đến 06)

1. **Tóm tắt:** 2 đến 4 câu.
2. **Bảng màn hình:**
   `| Màn | Đường dẫn | Tệp trang | Ai mở được | Làm được gì | API | Đi tới |`
   - "Ai mở được" lấy từ `FEATURE_ACCESS` và kiểm tra trong trang (chủ HTX, mã chức năng, thương lái...).
   - "API" ghi method và đường dẫn, ví dụ `POST api/zones`. Endpoint không thấy trên backend `origin/develop` thì thêm "(không thấy ở BE)".
3. **Luồng:** mỗi luồng một mục gồm tác nhân, điểm vào, các bước đánh số (màn → thao tác → API → trạng thái mới), kết thúc,
   nhánh rẽ và lỗi. Luồng có rẽ nhánh hoặc có từ hai tác nhân trở lên thì vẽ thêm sơ đồ Mermaid `flowchart`.
4. **Chỗ hở:** `| # | Mức | Mô tả | Bằng chứng (tệp:dòng) |`

## Chỗ hở cần tìm và mức độ

| Mức | Loại |
|---|---|
| Cao | Người dùng có quyền hợp lệ không làm xong được việc: nút hay link dẫn tới đường dẫn không có route; mobile gọi endpoint không có trên backend, hoặc lệch method/đường dẫn; mobile ẩn thao tác mà backend cho phép; màn cho vào nhưng dữ liệu chính bị backend chặn nên cả màn không dùng được; luồng dừng giữa chừng, không có màn cho bước kế tiếp |
| Vừa | Nút hay lối vào hiện cho người thiếu quyền, bấm vào thì backend từ chối (backend vẫn chặn đúng, chỉ là trải nghiệm xấu); route không có lối vào; `FeatureKey` không thuộc vai trò hay nhóm nào; màn thiếu trạng thái tải, lỗi, rỗng hoặc mất mạng (MSG07); model lệch với DTO của backend; mã `MSGxx` backend trả mà `SERVER_TEXT` thiếu; loại thông báo của backend thiếu trong `KINDS` |
| Thấp | Chữ hoặc tên gọi không thống nhất; tài liệu cũ mâu thuẫn với code (ví dụ `docs/owner-features.md`); có điểm trái quy tắc Zalo trong `CLAUDE.md` (link ra ngoài, chữ nhỏ hơn `0.9375rem`, ảnh dạng `/public`) |

Không tính là chỗ hở: màn chỉ có ở bản dev (`import.meta.env.DEV`, bản production không chứa) gọi server thử riêng như `payment-sandbox`.
Ghi các màn này ở phần ghi chú của tệp, không đưa vào bảng Chỗ hở.

Thao tác bị ẩn hoặc bị chặn có thể do chủ dự án cố ý (ví dụ chỉ Chủ HTX duyệt trên mobile). Khi không thấy quyết định đó trong
`CLAUDE.md` hay `docs/`, vẫn ghi là chỗ hở và thêm "cần chủ dự án xác nhận".

## Quy tắc viết

- Chỉ ghi điều thấy trong code và kèm đường dẫn tệp. Điều suy luận thì ghi rõ "(suy luận)".
- Viết tiếng Việt, câu ngắn, bảng gọn, không chép đoạn code dài. Đường dẫn tệp tính từ gốc repo mobile.
- Không sửa hay định dạng lại bất kỳ tệp nào ngoài `docs/overview/`. Không chạy `npm install`, không chạy deploy.

## Các đợt và nghiệm thu

| Đợt | Codex làm | Master nghiệm thu |
|---|---|---|
| 1 | `01` đến `04` | Đối chiếu ngẫu nhiên vài màn với code; kiểm tra mọi route của các khu vực này có mặt trong tài liệu |
| 2 | `05` (cùng luồng Codex với đợt 1, `--resume`) | Như đợt 1 |
| 3 | `06`, `90`, `README.md` (`--resume`) | Kiểm tra mọi route của app có mặt trong `docs/overview/*.md`; đọc kỹ `90-cho-ho.md` |

Xong ba đợt, Master báo chủ dự án và đề xuất các phiếu sửa cho những chỗ hở mức Cao. Chưa sửa gì khi chủ dự án chưa chọn.
