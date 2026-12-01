/** Kho một chỗ lưu mã máy: đọc trả null khi chưa có hoặc không dùng được, ghi không ném lỗi. */
export type DeviceIdStore = { read: () => string | null; write: (value: string) => void };

/** Mã máy hợp lệ: chuỗi 8 đến 64 ký tự chữ, số và gạch ngang (UUID). */
export const isDeviceId = (value: unknown): value is string => typeof value === "string" && /^[0-9A-Za-z-]{8,64}$/.test(value);

/**
 * Mã máy giữ ổn định giữa các lần mở app, để máy chủ nhận ra một điện thoại đã chấm công cho hai người trong cùng phiên. Đọc lần lượt các
 * kho (Zalo trước, localStorage sau) lấy mã hợp lệ đầu tiên; chưa có thì tạo bằng `create`. Mã tìm thấy được chép sang các kho còn thiếu,
 * để một kho bị xóa hay không dùng được không làm đổi mã.
 */
export function resolveDeviceId(stores: DeviceIdStore[], create: () => string): string {
  const found = stores.map((s) => s.read()).find(isDeviceId);
  const id = found ?? create();
  for (const store of stores) if (store.read() !== id) store.write(id);
  return id;
}
