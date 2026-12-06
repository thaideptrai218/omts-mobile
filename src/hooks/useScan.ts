import { useCallback } from "react";
import { useLocation, useNavigate, useSnackbar } from "zmp-ui";

import { ATTENDANCE_SCAN_PATH, routeForScan, withScanId } from "@/utils/scanTargets";
import { newOperationId } from "@/utils/operationId";
import { scanQr, ScanUnavailable } from "@/services/zaloService";

/**
 * Quét QR rồi mở màn tương ứng với mã (nút giữa thanh điều hướng). Ngoài Zalo không có máy quét nên mở màn truy
 * xuất để nhập mã lô; trong Zalo mà người dùng đóng máy quét thì không làm gì.
 */
export function useScan() {
  const navigate = useNavigate();
  const { openSnackbar } = useSnackbar();
  const { pathname } = useLocation();

  return useCallback(async () => {
    try {
      const to = routeForScan(await scanQr());
      // Đang ở màn kết quả điểm danh thì thay chính nó: Back không quay về một mã cũ đã hết hạn.
      if (to) navigate(withScanId(to, newOperationId()), { replace: pathname === ATTENDANCE_SCAN_PATH });
      else openSnackbar({ text: "Mã QR này không phải mã của HTX Thủy Sản Trung Nam. Hãy quét mã in trên bao bì hàu.", type: "warning", duration: 5000 });
    } catch (err) {
      if (err instanceof ScanUnavailable && !err.insideZalo) {
        navigate("/trace");
        openSnackbar({ text: "Chỉ quét được khi mở trong Zalo. Bạn có thể nhập mã lô.", type: "info", duration: 5000 });
      }
    }
  }, [navigate, openSnackbar, pathname]);
}
