import { useState } from "react";
import { useSnackbar } from "zmp-ui";

import { errorText } from "@/utils/errorText";

/**
 * Chạy một thao tác ghi (lưu, duyệt, khóa…): `busy` để khóa nút, lỗi hiện bằng snackbar tiếng Việt, thành công
 * hiện `success` nếu có. Trả về kết quả, hoặc undefined khi lỗi. `describe` đổi lỗi thành chữ cho màn có câu riêng.
 */
export function useAction(describe: (error: unknown) => string = errorText) {
  const { openSnackbar } = useSnackbar();
  const [busy, setBusy] = useState(false);

  async function run<T>(action: () => Promise<T>, success?: string): Promise<T | undefined> {
    setBusy(true);
    try {
      const result = await action();
      if (success) openSnackbar({ text: success, type: "success", duration: 4000 });
      return result;
    } catch (err) {
      openSnackbar({ text: describe(err), type: "error", duration: 6000 });
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  return { busy, run };
}
