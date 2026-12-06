# Tin Zalo của HTX chỉ mở màn chính (07/12/2026)

## Vấn đề

Kênh thông báo đã chốt là Zalo ZNS/OA do backend gửi (OMTS-215, PR #46, đã merge vào nhánh này trên máy). Chủ dự án hỏi: nếu
mỗi thông báo đều gửi một tin mẫu từ OA tới Zalo của số điện thoại đó thì mobile phải sửa gì. Rồi chốt: bấm tin chỉ mở màn
chính, "đừng dẫn tới màn nào, không cần thiết".

## Hiện trạng trước khi sửa

- Backend đã gửi hai tin ZNS có link mở thẳng một màn:
  - "Lời mời làm việc": `{MiniAppUrl}/account/work-invitations?plan=<id>`;
  - "Lệnh làm việc": `{MiniAppUrl}/manage/work-plans?plan=<id>`.
- `ZMPRouter` của ZaUI là `BrowserRouter` với đường gốc `/zapps/<app id>`. Nếu Zalo mở đúng đường dẫn sau mã app, router vẽ
  luôn màn đó.
- Người chưa có phiên trên máy bị `SessionGuard` đẩy sang `/link`. Đăng nhập im lặng xong thì về `/`, mất màn đích. Màn thì
  đã mở ra, nhưng không phải màn trong link.
- Chuông chỉ tải số chưa đọc khi màn chính vừa hiện. App đang chạy nền mà người dùng bấm tin Zalo để quay lại thì chuông vẫn
  hiện số cũ.

## Cách sửa (chỉ mobile)

Không sửa backend, vì web dùng chung backend. App tự bỏ đường dẫn màn khi mở, nên link nào cũng vào màn chính:

- `homeOnLaunch` (`src/utils/launchPath.ts`, hàm thuần có test) tính địa chỉ màn chính:
  - giữ đường gốc `/zapps/<app id>`;
  - bỏ phần đường dẫn màn;
  - giữ nguyên phần sau `?`. Zalo truyền tham số ở đó (`env`…), router của ZaUI đọc `env` để tính đường gốc, và mã truy
    xuất `?origin=` vốn mở ở màn chính.
- `main.tsx` gọi `history.replaceState` **trước khi render**, nên màn trong link không bao giờ vẽ và không gọi API của nó.
  Làm trong `SessionGuard` bằng `navigate("/")` thì không được: màn đích đã vẽ một lần, và hiệu ứng chuyển sang `/link` chạy
  cùng lượt với đường dẫn cũ.
- Chuông tải lại số chưa đọc khi app quay lại: `onAppResumed` của Zalo, và `visibilitychange` cho trình duyệt.

App không chia sẻ link nào mở thẳng một màn (không dùng `openShareSheet`), nên không có gì khác bị ảnh hưởng. Thông báo trong
mục Thông báo của app vẫn mở màn liên quan khi bấm (`KINDS[type].to`); quyết định này chỉ nói về tin Zalo.

## Còn chưa rõ

- Tài liệu Zalo (`openShareSheet`, `getRouteParams`, "Lỗi thường gặp") không nói hai điều:
  - link có đường dẫn sau mã app có mở đúng đường dẫn đó không;
  - khi app đang chạy nền, bấm link thì Zalo tải lại app hay giữ màn đang mở.

  Phải thử trên bản Testing. Nếu Zalo giữ màn đang mở, người dùng ở lại màn đó, chuông vẫn có số mới.
- Link trong tin chỉ cần là `https://zalo.me/s/<miniAppId>/`: mẫu tin ZNS và cấu hình `Zalo:Zns:MiniAppUrl` ở backend.

## Bản build trước khi deploy Testing

- **Địa chỉ server thử thanh toán nằm trong bản build**, dù màn thử chỉ có ở bản dev. Bundle có
  `const _r={BASE_URL:"./",DEV:!1,…,VITE_API_BASE_URL:…,VITE_PAYMENT_SANDBOX_URL:…,VITE_VIETMAP_API_KEY:…}`.
  - Nguyên nhân: Jotai (bản ESM) viết `import.meta.env ? import.meta.env.MODE : void 0`. Mã đọc cả đối tượng
    `import.meta.env` nên Vite thay bằng đối tượng chứa mọi biến `VITE_*`.
  - Sửa `PAYMENT_SANDBOX_URL` thành `import.meta.env.DEV ? … : ""` không có tác dụng (bundle giữ nguyên mã băm), nên đã
    hoàn tác.
  - Cách sửa đúng: chuyển `VITE_PAYMENT_SANDBOX_URL` sang `.env.development.local`, file Vite chỉ đọc khi chạy dev.
    Bundle giờ chỉ còn `VITE_API_BASE_URL` và khóa bản đồ, hai thứ vốn phải công khai.
- **`www` không được dọn giữa các lần build.** `root` là `./src`, còn `www` nằm ngoài root, nên Vite mặc định không xóa
  (`emptyOutDir` mặc định `false` trong trường hợp này). Đã thêm `build.emptyOutDir: true`. Kiểm bằng
  `find www -newer vite.config.mts`: mọi file đều của lần build mới. Bốn file `index.*.module.js` là bốn phần khác nhau
  của cùng một lần build, không phải file cũ.

## Lỗi gặp

- **Sửa `env.ts` bằng heredoc báo không tìm thấy dòng.** Git Bash bỏ dấu `\` trong regex `/\/+$/` của heredoc, nên chuỗi cần
  thay không khớp. Dùng công cụ Edit cho dòng có regex.
- **`npm start` báo `Error: Port 3000 is already in use`.** Một `zmp start` cũ vẫn giữ cổng. Tìm bằng `Get-NetTCPConnection
  -LocalPort 3000` và xem dòng lệnh của tiến trình để chắc là `zmp-cli` rồi mới tắt.
- **PowerShell báo `Variable reference is not valid. ':' was not followed by a valid variable name character`.** Lỗi ở chuỗi
  `"bo qua $port: ..."`: dấu `:` ngay sau tên biến làm PowerShell hiểu là tên ổ đĩa (`$env:`). Viết `${port}:`.

## Kiểm tra

- `npx tsc --noEmit`, `npx eslint src --max-warnings=0`, `npm test` (292 test, thêm 3 test cho `homeOnLaunch`), `npm run build`.
- Chạy `npm start` với máy chủ giả: mở `/account/work-invitations?plan=abc`, `/manage/work-plans?plan=abc`, `/notifications`
  đều vào màn chính. `/?origin=ABC123` giữ tham số. Điều hướng trong app vẫn bình thường, không lỗi JS.
