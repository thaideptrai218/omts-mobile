# Dọn code thừa và đổi tên hệ thống trong chữ của app (07/12/2026)

## Vấn đề

Chủ dự án yêu cầu: "xóa hết những thứ thừa trong code đi, những function, method cũ. Sửa hệ thống từ omts thành HTX Thủy Sản
Trung Nam".

## Tìm code thừa

TypeScript và ESLint chỉ bắt biến không dùng **trong một file**. Hàm export ra mà không file nào import thì không công cụ nào trong
repo báo. Dùng `knip` (chạy bằng `npx`, không thêm vào `package.json`) với cấu hình tạm:

```json
{
  "entry": ["src/app.ts", "src/**/*.test.ts"],
  "project": ["src/**/*.{ts,tsx}"],
  "ignoreExportsUsedInFile": true
}
```

`ignoreExportsUsedInFile` để `knip` chỉ báo export không ai dùng ở bất kỳ đâu, kể cả trong chính file đó. Kết quả và cách xử lý:

| Báo | Xử lý |
|---|---|
| File không ai import: `components/Clock`, `components/Logo`, `dashboard/components/ActionGrid` | Xóa |
| Export không ai dùng: `cooperativeThresholds` (`farmService`), `DATA_SCOPE`, `SUBJECT_TYPE` (`labels.ts`) | Xóa |
| `unregisterPushDevice` | Giữ: PR #46 đang gỡ cả phần đăng ký thiết bị push, xóa ở đây sẽ xung đột |
| Gói dev `cross-env`, `postcss-cli`, `postcss-preset-env` | Gỡ. Không script nào gọi, `postcss.config.js` chỉ dùng `tailwindcss` và `autoprefixer`, `zmp-cli` cũng không dùng. |
| `zmp` không có trong `package.json` | Giữ: `zmp-cli` cài toàn cục |

`knip` không thấy được hai loại thừa khác, phải tự kiểm:

- **Màn không còn đường vào.** Cả 47 `FeatureKey` đều có màn trong `FEATURE_ROUTES`, nên `/feature/:key` (`FeaturePage`, màn
  "Chức năng này sắp có") không bao giờ mở. Đã xóa màn và route, đổi `FEATURE_ROUTES` thành `Record<FeatureKey, string>`. Từ nay
  TypeScript báo lỗi nếu thêm chức năng mà chưa có màn, đúng quy định Zalo không nhận chức năng dở. Không có route nào mồ côi:
  111 route đều có đường dẫn trỏ tới.
- **Class CSS không ai dùng.** 21 class trong `app.scss`, tổng 219 dòng:
  - `.actions*`, `.role-chip*`, `.detail-header`, `.screen--detail`;
  - `.lot`, `.lot__code`, `.lot__product`, `.lot__verified`, `.lot__journey-title`;
  - `.linked`, `.menu-row--danger`, `.sheet-hint`, `.pref__title`, `.form__group`, `.form__legend`, `.two-col`.

### Báo nhầm khi tìm class CSS

- Tên ghép lúc chạy, ví dụ `` `waves${tall ? " waves--tall" : ""}` ``: chuỗi `"waves"` không xuất hiện nguyên vẹn. Script coi
  phần đầu của template literal là tên class đã dùng.
- Trùng tên biến: `actions`, `lot`, `linked` là tên biến hoặc khóa object ở nhiều file. Với class một từ, chỉ tính khi nằm trong
  `className`.
- Họ class dùng một phần: `.lot__facts` vẫn dùng ở `ProvenanceProducts`, nên chỉ xóa các class con khác, giữ `.lot__facts`.
- `.vietmapgl-*` là class của thư viện bản đồ VIETMAP, app chỉ ghi đè: giữ.

## Lỗi gặp và cách sửa

- **Script xóa CSS báo `TypeError: Cannot read properties of undefined (reading 'slice')` ở `process.argv`.** Hàm trong script
  tên `process`, mà khai báo hàm được kéo lên đầu module nên che biến toàn cục `process` của Node. Đổi tên hàm thành `walkCss`.
- **`grep -rl -- "$c" src --include=*.tsx` báo `--include=*.tsx: No such file or directory`.** Sau `--`, mọi thứ là tên file. Đặt
  `--include` trước `--`, hoặc dùng `-e`.
- **Script xóa CSS làm lệch thụt lề.** Khi bỏ `.actions__item:active` khỏi danh sách selector trong khối `body[zaui-theme="dark"]`,
  các selector còn lại mất thụt lề. Script cũng xóa comment `/* Tùy chọn thông báo */`, vốn là tiêu đề của cả nhóm `.pref*` chứ
  không riêng `.pref__title`. Đã sửa tay hai chỗ; kiểm lại bằng `git diff`: chỉ còn dòng bị xóa, không có dòng thêm.

## Đổi "OMTS" trong chữ của app

Quyết định cũ (CLAUDE.md mục 1) là giữ "OMTS" trong câu chữ. Chủ dự án đổi: người dùng không biết "OMTS" là gì. Quy tắc áp dụng:

| "OMTS" đang chỉ | Viết thành | Ví dụ |
|---|---|---|
| Hệ thống, tài khoản, dữ liệu, máy chủ, trang web | "HTX Thủy Sản Trung Nam" | "Tài khoản Zalo này chưa liên kết với tài khoản HTX Thủy Sản Trung Nam." |
| Chính Mini App đang dùng | "app" | "Chỉ chấm công được khi mở app trong Zalo." |
| Câu không cần tên | Bỏ tên | "Tài khoản đăng nhập", "không đăng nhập được cho tới khi mở khóa" |

Tên viết tắt `COOPERATIVE.shortName` (dòng nhỏ trên trang chủ) đổi theo đúng cách viết của chủ dự án: "HTX Thủy Sản Trung Nam".

Không đổi:
- tên kỹ thuật: khóa `omts.*` trong nativeStorage (đổi là mọi người mất phiên), tiền tố `OMTS-PLAN` của mã QR điểm danh (backend
  ký và kiểm), `__OMTS_FAKE_ZALO__`;
- câu ở màn Tùy chọn thông báo: PR #46 xóa hộp "OMTS sẽ gửi…" và thêm câu mới cũng có "OMTS", nên chờ #46 vào rồi mới đổi.
  Đã đổi sau khi merge #46 trên máy: "Bật thêm ở đây để HTX Thủy Sản Trung Nam gửi tin qua Zalo".

## Kiểm tra

`npx tsc --noEmit`, `npx eslint src --max-warnings=0`, `npm test` (289 test), `npm run build`: đều qua, cả sau khi gỡ ba gói dev.
