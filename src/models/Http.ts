/**
 * Nguồn access token cho các request cần đăng nhập. Do `features/auth/services/sessionService.ts` cung cấp,
 * tách ra để module HTTP không phụ thuộc ngược vào phiên đăng nhập.
 */
export type AuthProvider = {
  /** Token còn hạn (tự làm mới khi sắp hết); "none" khi chưa đăng nhập; "expired" khi không làm mới được. */
  getAccessToken: () => Promise<string | "none" | "expired">;
  /** Làm mới sau khi server trả 401; true khi đã có token mới. */
  refresh: () => Promise<boolean>;
  /** Phiên không còn dùng được: xóa phiên và báo MSG19. */
  onExpired: () => void;
};

export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  /** Gửi multipart (tải tệp); trình duyệt tự đặt Content-Type kèm boundary. */
  form?: FormData;
  /** false: không gắn token cho API công khai. Mặc định true. */
  auth?: boolean;
  /** Token dùng riêng cho request này (đăng xuất, xả hàng đợi thu hồi phiên). */
  token?: string;
  /** Hủy request đang chờ (người dùng bấm Hủy, rời màn hình). Hủy thì ném `DOMException` AbortError. */
  signal?: AbortSignal;
  /** Quá thời gian (mili giây) thì ném `TimeoutError`. Mặc định không giới hạn, giữ nguyên với mọi nơi gọi cũ. */
  timeoutMs?: number;
};

/** Một giá trị trên đường dẫn truy vấn; null, undefined và chuỗi rỗng thì không gửi. */
export type QueryValue = string | number | boolean | null | undefined | readonly string[];
