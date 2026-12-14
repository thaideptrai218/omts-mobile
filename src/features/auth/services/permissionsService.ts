import type { MyPermissions } from "@/features/auth/models/Permissions";
import { getDefaultStore } from "jotai";

import { api } from "@/services/httpClient";
import { permissionsAtom, permissionsLoadErrorAtom, sessionAtom } from "@/features/auth/state/authAtoms";
import { errorText } from "@/utils/errorText";

const store = getDefaultStore();
const pending = new Map<string, Promise<MyPermissions>>();

/**
 * Tải quyền hiệu lực của tài khoản để dựng menu. Mobile không có cổng mật khẩu tạm hay xác minh số
 * điện thoại: số đã được Zalo xác minh lúc liên kết, mật khẩu chỉ dùng cho bản web.
 */
export async function loadPermissions(): Promise<MyPermissions> {
  const accountId = store.get(sessionAtom)?.accountId;
  if (!accountId) throw new Error("Vui lòng liên kết tài khoản.");
  const inFlight = pending.get(accountId);
  if (inFlight) return inFlight;
  store.set(permissionsLoadErrorAtom, null);

  const request = api<MyPermissions>("/api/me/permissions", { timeoutMs: 10_000 })
    .then((permissions) => {
      if (isCurrent()) store.set(permissionsAtom, permissions);
      return permissions;
    })
    .catch((err: unknown) => {
      if (isCurrent()) store.set(permissionsLoadErrorAtom, { accountId, message: errorText(err) });
      throw err;
    })
    .finally(() => { pending.delete(accountId); });
  const isCurrent = () => store.get(sessionAtom)?.accountId === accountId;
  pending.set(accountId, request);
  return request;
}

/** Các màn chờ đọc lỗi của cùng lần tải từ atom. */
export function requestPermissions() {
  void loadPermissions().catch(() => undefined);
}

/** Người dùng có quyền xem (hoặc thao tác bất kỳ) trên một chức năng trong danh mục của backend. */
export function hasFunction(permissions: MyPermissions | null, functionCode: string): boolean {
  return permissions?.functions.some((f) => f.function === functionCode && f.actions.length > 0) ?? false;
}
