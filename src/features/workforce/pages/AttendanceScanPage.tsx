import type { AttendanceScanned } from "@/features/workforce/models/WorkDayPlan";
import { useEffect, useRef, useState } from "react";
import { Button, useLocation, useNavigate } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import FormError from "@/components/FormError/FormError";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { scanAttendance } from "@/features/workforce/services/workDayPlanService";
import { clock } from "@/features/workforce/utils/workText";
import { useScan } from "@/hooks/useScan";
import { errorText } from "@/utils/errorText";
import "@/features/workforce/styles/workforce.scss";

/**
 * Kết quả điểm danh (quyết định 29/11/2026): nút Quét mã đọc được mã QR vào ca hoặc ra ca của người phụ trách kế hoạch thì mở màn này với `?code=`; màn gửi
 * mã một lần, máy chủ ghi giờ cho hồ sơ nhân viên gắn với tài khoản và trả giờ đã ghi. Mã sai, hết hạn, hoặc người quét không có tên trong kế hoạch thì hiện lý do.
 */
export default function AttendanceScanPage() {
  const code = new URLSearchParams(useLocation().search).get("code") ?? "";
  const navigate = useNavigate();
  const scan = useScan();
  const [result, setResult] = useState<AttendanceScanned | null>(null);
  const [error, setError] = useState("");
  const sent = useRef<string | null>(null);

  // Gửi mỗi mã một lần, kể cả khi màn vẽ lại; quét mã khác thì đường dẫn đổi và gửi mã mới.
  useEffect(() => {
    if (!code || sent.current === code) return;
    sent.current = code;
    setResult(null);
    setError("");
    scanAttendance(code).then(setResult, e => setError(errorText(e)));
  }, [code]);

  const checkIn = result?.action === "CheckIn";
  const warning = result?.messageCode === "MSG-LABOR-12";
  return <ManagePage title="Điểm danh" footer={<div className="sheet-actions">
    <Button fullWidth size="large" onClick={() => void scan()}>Quét mã khác</Button>
    <Button fullWidth size="large" variant="secondary" onClick={() => navigate("/", { replace: true })}>Về trang chủ</Button>
  </div>}>
    <div className="card form" role="status">
      {!code ? <p>Không có mã điểm danh. Bấm Quét mã khác để quét mã của người phụ trách.</p>
        : result ? <>
          <div><Badge text={checkIn ? "Đã vào ca" : "Đã ra ca"} tone={warning ? "warning" : "success"} /></div>
          <p className="block__title">{checkIn ? "Vào ca" : "Ra ca"} lúc {clock(result.at)}</p>
          <p className="form__hint">Kế hoạch {result.planCode}.{warning ? " Chưa có giờ vào: ngày này chưa tính công cho tới khi Chủ HTX ghi bù giờ vào." : ""}</p>
        </>
        : error ? <>
          <p className="block__title">Chưa điểm danh được</p>
          <FormError text={error} />
          <p className="form__hint">Mã tự đổi sau vài chục giây: nhờ người phụ trách mở mã mới rồi quét lại, hoặc nhờ điểm danh hộ.</p>
        </>
        : <p>Đang điểm danh...</p>}
    </div>
  </ManagePage>;
}
