import { useEffect, useState } from "react";

import { serverNow } from "@/utils/serverClock";

/**
 * Đồng hồ cho đếm ngược: trả về giờ hiện tại theo đồng hồ máy chủ (mili giây) và cập nhật mỗi `everyMs` khi `active`. `active` false thì dừng hẳn,
 * để màn không có gì đếm ngược không phải vẽ lại mỗi giây.
 */
export function useNow(active: boolean, everyMs = 1000): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (!active) return;
    setNow(serverNow());
    const timer = window.setInterval(() => setNow(serverNow()), everyMs);
    return () => window.clearInterval(timer);
  }, [active, everyMs]);
  return now;
}
