import type { LotWeighingSheet } from "@/features/sales/models/LotWeighing";
import { useEffect, useRef } from "react";

import { onAppResumed } from "@/services/zaloService";

/** Nhịp hỏi lại phiếu cân khi màn đang mở. */
const REFRESH_MS = 5000;

/**
 * Tự đọc lại phiếu cân khi màn đang mở để thấy số của bên kia, việc gửi, báo sai hay đồng ý mà không phải thoát ra vào lại. Hỏi mỗi 5 giây, và hỏi ngay khi app hiện lại;
 * app ra nền thì không hỏi, `stopped` (lô đã đóng) thì dừng hẳn. `blocked`: đang lưu lồng hoặc đang mở bước xác nhận, báo sai. Lúc đó không đổi phiếu dưới tay người dùng:
 * phiên bản họ gửi đi phải là phiên bản của số họ đang nhìn. Câu trả lời về sau khi phiếu đã đổi thì bỏ. Lỗi mạng khi hỏi ngầm không báo: lần sau hỏi tiếp.
 */
export function useSheetRefresh({ sheet, load, apply, blocked, stopped }: {
  sheet: LotWeighingSheet | null;
  load: () => Promise<LotWeighingSheet>;
  apply: (sheet: LotWeighingSheet) => void;
  blocked: boolean;
  stopped: boolean;
}) {
  const latest = useRef({ sheet, load, apply, blocked });
  latest.current = { sheet, load, apply, blocked };

  useEffect(() => {
    if (stopped) return;
    let cancelled = false;
    let running = false;
    const refresh = async () => {
      const start = latest.current;
      if (running || document.hidden || start.blocked || !start.sheet) return;
      running = true;
      try {
        const next = await start.load();
        const now = latest.current;
        if (cancelled || now.blocked || now.sheet !== start.sheet) return;
        if (JSON.stringify(next) !== JSON.stringify(now.sheet)) now.apply(next);
      } catch {
        // Hỏi ngầm: mất mạng thì phiếu đang hiện vẫn dùng được, lần sau hỏi tiếp.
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
