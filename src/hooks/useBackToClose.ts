import { useEffect, useRef } from "react";

/**
 * Cho một màn toàn màn (phủ lên trang, không phải route) đóng khi người dùng bấm Back của Android hoặc vuốt lùi của Zalo, thay vì rời cả trang bên dưới. Khi màn mở thì thêm một mục
 * vào lịch sử (cùng địa chỉ, giữ nguyên state của router); Back lấy mục đó đi và gọi `onClose`. Màn đóng bằng nút thì bỏ mục đã thêm, chỉ khi nó vẫn đang là mục hiện tại,
 * để không lùi nhầm khỏi một trang khác.
 */
export function useBackToClose(onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    let popped = false;
    window.history.pushState({ ...(window.history.state as object | null), omtsOverlay: true }, "");
    const onPop = () => { popped = true; closeRef.current(); };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (!popped && (window.history.state as { omtsOverlay?: boolean } | null)?.omtsOverlay) window.history.back();
    };
  }, []);
}
