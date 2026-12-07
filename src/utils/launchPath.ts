/** Phần địa chỉ trình duyệt mà `homeOnLaunch` cần, để test không phải dựng `window.location`. */
export type LaunchLocation = { pathname: string; search: string; hash: string };

/**
 * Địa chỉ màn chính cho lần mở app này, hoặc null khi app đã mở ở màn chính. Mở app từ một link (tin Zalo của HTX, link có
 * đường dẫn màn) luôn bắt đầu ở màn chính, không mở thẳng màn ghi trong link (chủ dự án chốt 07/12/2026): người dùng xem
 * thông báo bằng chuông ở màn chính.
 *
 * Giữ đường gốc `/zapps/<app id>` của bản chạy trong Zalo và giữ nguyên phần sau `?`: Zalo truyền tham số ở đó (`env`…), router
 * của ZaUI đọc `env` để tính đường gốc, và mã truy xuất mở bằng `?origin=` ở màn chính.
 */
export function homeOnLaunch(location: LaunchLocation): string | null {
  const base = /^\/zapps\/[^/]+/.exec(location.pathname)?.[0] ?? "";
  const screen = location.pathname.slice(base.length);
  if (screen === "" || screen === "/") return null;
  return `${base}/${location.search}${location.hash}`;
}
