import { useEffect, useState } from "react";

/**
 * Đồng hồ cho đếm ngược: trả về giờ hiện tại (mili giây) và cập nhật mỗi `everyMs` khi `active`. `active` false thì dừng hẳn,
 * để màn không có gì đếm ngược không phải vẽ lại mỗi giây.
 */
export function useNow(active: boolean, everyMs = 1000): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(timer);
  }, [active, everyMs]);
  return now;
}
