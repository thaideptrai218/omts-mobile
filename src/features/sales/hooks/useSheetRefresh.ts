import { useEffect, useRef } from "react";

import { isApiError } from "@/services/errors";
import { onAppResumed } from "@/services/zaloService";

/** Nhịp hỏi lại phiếu cân khi màn đang mở. */
const REFRESH_MS = 5000;

/**
 * Tự đọc lại phiếu cân đang mở (hay danh sách phiếu của lô) khi màn đang mở để thấy số của bên kia, việc gửi, báo sai hay đồng ý mà không phải thoát ra vào lại. Hỏi mỗi 5 giây, và hỏi ngay khi app hiện lại;
 * app ra nền thì không hỏi, `stopped` (lô đã đóng) thì dừng hẳn. `blocked`: đang lưu lồng hoặc đang mở bước xác nhận, báo sai. Lúc đó không đổi phiếu dưới tay người dùng:
 * phiên bản họ gửi đi phải là phiên bản của số họ đang nhìn. Câu trả lời về sau khi phiếu đã đổi thì bỏ. Lỗi mạng khi hỏi ngầm không báo: lần sau hỏi tiếp.
 * Phiếu vừa bị xóa ở máy khác (404) thì gọi `onGone`.
 */
export function useSheetRefresh<T>({ data, load, apply, blocked, stopped, onGone }: {
  data: T | null;
  load: () => Promise<T>;
  apply: (data: T) => void;
  blocked: boolean;
  stopped: boolean;
  onGone: () => void;
}) {
  const latest = useRef({ data, load, apply, blocked, onGone });
  latest.current = { data, load, apply, blocked, onGone };

  useEffect(() => {
    if (stopped) return;
    let cancelled = false;
    let running = false;
    const refresh = async () => {
      const start = latest.current;
      if (running || document.hidden || start.blocked || start.data === null) return;
      running = true;
      try {
        const next = await start.load();
        const now = latest.current;
        if (cancelled || now.blocked || now.data !== start.data) return;
        if (JSON.stringify(next) !== JSON.stringify(now.data)) now.apply(next);
      } catch (error) {
        // Hỏi ngầm: mất mạng thì phiếu đang hiện vẫn dùng được, lần sau hỏi tiếp.
        const now = latest.current;
        if (!cancelled && !now.blocked && now.data === start.data && isApiError(error) && error.status === 404) now.onGone();
      } finally {
        running = false;
      }
    };
    const timer = window.setInterval(() => void refresh(), REFRESH_MS);
    const visible = () => void refresh();
    document.addEventListener("visibilitychange", visible);
    const offResume = onAppResumed(visible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      offResume();
    };
  }, [stopped]);
}
