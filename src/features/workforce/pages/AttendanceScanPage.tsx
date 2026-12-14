import { useEffect, useState } from "react";
import { Button, useLocation, useNavigate } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { ScanRequestSheet } from "@/features/workforce/components/ScanRequestSheet/ScanRequestSheet";
import { scanAttendance } from "@/features/workforce/services/workDayPlanService";
import { runAttendanceScan, type ScanOutcome } from "@/features/workforce/utils/attendanceScanFlow";
import { scanSuccessLine } from "@/features/workforce/utils/attendanceScanText";
import { clock } from "@/features/workforce/utils/workText";
import { useScan } from "@/hooks/useScan";
import { deviceId } from "@/services/deviceIdService";
import { sentScans } from "@/services/sentScansService";
import { insideZalo, openZaloPermissionSetting, zaloAccessTokenOrNull, zaloLocationTokenOrNull } from "@/services/zaloService";
import "@/features/workforce/styles/workforce.scss";

type Phase = { kind: "checking" } | ScanOutcome;

/**
 * Kết quả điểm danh bằng mã QR của phiên: nút Quét mã đọc được mã vào ca hoặc ra ca thì mở màn này với `?code=` và `?scan=` (mã định danh của lần quét). Màn lấy vị trí
 * ngay ("Đang kiểm tra vị trí…"), gửi mã cùng hai token của Zalo và mã máy một lần cho mỗi lần quét; máy chủ kiểm tra mã, phiên, vị trí và máy rồi ghi giờ. Thành công thì
 * báo giờ, kế hoạch, khoảng cách; bị từ chối thì nói rõ lý do, và khi có thể thì mời gửi yêu cầu chấm công điền sẵn.
 * Khi quay lại màn này, lần quét đã được máy chủ xác nhận sẽ hiện "Đã gửi".
 */
export default function AttendanceScanPage() {
  const params = new URLSearchParams(useLocation().search);
  const code = params.get("code") ?? "";
  // Đường dẫn cũ (chưa có `scan`) coi mã là định danh.
  const scanId = params.get("scan") || code;
  const navigate = useNavigate();
  const scan = useScan();
  const [phase, setPhase] = useState<Phase>({ kind: "checking" });
  const [requesting, setRequesting] = useState(false);
  const [requested, setRequested] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Token vị trí dùng một lần và sống ngắn nên lấy ngay trước khi gửi.
  useEffect(() => {
    if (!code) return;
    let active = true;
    setRequested(false);
    setPhase({ kind: "checking" });
    void runAttendanceScan(scanId, code, {
      guard: sentScans, accessToken: zaloAccessTokenOrNull, locationToken: zaloLocationTokenOrNull, insideZalo, deviceId, post: scanAttendance,
    }).then((outcome) => { if (active) setPhase(outcome); });
    return () => { active = false; };
  }, [code, scanId, attempt]);

  const refusal = phase.kind === "refused" ? phase.refusal : null;
  const result = phase.kind === "done" ? phase.result : null;
  const checkIn = result?.action === "CheckIn";
  const warning = result?.messageCode === "MSG-LABOR-12";
  return <ManagePage title="Điểm danh" footer={<div className="sheet-actions">
    <Button fullWidth size="large" onClick={() => void scan()}>{refusal || phase.kind === "already" ? "Quét lại" : "Quét mã khác"}</Button>
    <Button fullWidth size="large" variant="secondary" onClick={() => navigate("/", { replace: true })}>Về trang chủ</Button>
  </div>}>
    <div className="card form" role="status">
      {!code ? <p>Không có mã điểm danh. Bấm Quét mã khác để quét mã của người phụ trách.</p>
        : phase.kind === "already" ? <>
          <div><Badge text="Đã gửi" tone="neutral" /></div>
          <p className="scan-result__line">Mã này đã được gửi.</p>
          <p className="form__hint">Kết quả đã hiện ở lần quét trước. Cần quét mã mới thì bấm Quét lại.</p>
        </>
        : result ? <>
          <div><Badge text={checkIn ? "Đã vào ca" : "Đã ra ca"} tone={warning ? "warning" : "success"} /></div>
          <p className="scan-result__line">{scanSuccessLine(result.planCode, clock(result.at), checkIn, result.distanceMeters)}</p>
          {warning && <p className="form__hint">Chưa có giờ vào: ngày này chưa tính công cho tới khi Chủ HTX ghi bù giờ vào.</p>}
          {result.warning && !warning && <p className="form__hint">{result.warning}</p>}
        </>
        : refusal ? <>
          <div><Badge text="Chưa điểm danh được" tone="danger" /></div>
          <p className="scan-result__line">{refusal.text}</p>
          {phase.kind === "refused" && phase.canRetry && <Button fullWidth size="large" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>Thử lại</Button>}
          {refusal.locationHelp && <Button fullWidth size="large" variant="secondary" onClick={() => void openZaloPermissionSetting()}>Mở cài đặt quyền vị trí</Button>}
          {requested
            ? <p className="status-note" role="status">Đã gửi yêu cầu chấm công. Người phụ trách hoặc Chủ HTX sẽ xem và duyệt.</p>
            : refusal.requestDraft && <Button fullWidth size="large" onClick={() => setRequesting(true)}>Gửi yêu cầu chấm công</Button>}
          {refusal.hint && <p className="form__hint">{refusal.hint}</p>}
        </>
          : <p>Đang kiểm tra vị trí…</p>}
    </div>
    {refusal?.requestDraft && <ScanRequestSheet draft={refusal.requestDraft} visible={requesting} onClose={() => setRequesting(false)}
      onSent={() => { setRequesting(false); setRequested(true); }} />}
  </ManagePage>;
}
