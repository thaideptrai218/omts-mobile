import { nativeStorage } from "zmp-sdk/apis";

import { type DeviceIdStore, resolveDeviceId } from "@/utils/deviceId";
import { newOperationId } from "@/utils/operationId";

const KEY = "omts.deviceId";

/** Zalo `nativeStorage` trước; `localStorage` khi chạy ngoài Zalo hoặc chưa được cấp quyền lưu trữ. Lỗi của kho nào thì bỏ qua kho đó. */
const STORES: DeviceIdStore[] = [
  {
    read: () => { try { return nativeStorage.getItem(KEY) || null; } catch { return null; } },
    write: (value) => { try { nativeStorage.setItem(KEY, value); } catch { /* chưa được cấp quyền lưu trữ */ } },
  },
  {
    read: () => { try { return window.localStorage.getItem(KEY); } catch { return null; } },
    write: (value) => { try { window.localStorage.setItem(KEY, value); } catch { /* không có localStorage */ } },
  },
];

let cached: string | null = null;

/** Mã máy của điện thoại này (UUID tạo một lần), gửi kèm mỗi lần quét điểm danh. Máy chủ chỉ lưu bản băm. */
export function deviceId(): string {
  cached ??= resolveDeviceId(STORES, newOperationId);
  return cached;
}
