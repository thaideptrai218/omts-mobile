import type { ScanRefusal } from "@/features/workforce/models/AttendanceSession";
import type { AttendanceScanned } from "@/features/workforce/models/WorkDayPlan";
import { useEffect, useRef, useState } from "react";
import { Button, useLocation, useNavigate } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { ScanRequestSheet } from "@/features/workforce/components/ScanRequestSheet/ScanRequestSheet";
import { scanAttendance } from "@/features/workforce/services/workDayPlanService";
import { describeScanRefusal, scanSuccessLine } from "@/features/workforce/utils/attendanceScanText";
import { clock } from "@/features/workforce/utils/workText";
import { useScan } from "@/hooks/useScan";
import { deviceId } from "@/services/deviceIdService";
import { NotInZalo, openZaloPermissionSetting, zaloAccessToken, zaloLocationTokenOrNull } from "@/services/zaloService";
import "@/features/workforce/styles/workforce.scss";

type Phase =
  | { kind: "checking" }
  | { kind: "done"; result: AttendanceScanned }
  | { kind: "refused"; refusal: ScanRefusal };

const NOT_IN_ZALO = "Chỉ chấm công được khi mở OMTS trong Zalo.";

/**
 * Kết quả điểm danh bằng mã QR của phiên: nút Quét mã đọc được mã vào ca hoặc ra ca thì mở màn này với `?code=`. Màn lấy vị trí ngay ("Đang kiểm tra vị trí…"),
 * gửi mã cùng hai token của Zalo và mã máy một lần; máy chủ kiểm tra mã, phiên, vị trí và máy rồi ghi giờ. Thành công thì báo giờ, kế hoạch, khoảng cách;
 * bị từ chối thì nói rõ lý do, và khi máy chủ đã ghi lại lần quét thì mời gửi yêu cầu chấm công điền sẵn.
 */
export default function AttendanceScanPage() {
  const code = new URLSearchParams(useLocation().search).get("code") ?? "";
  const navigate = useNavigate();
  const scan = useScan();
  const [phase, setPhase] = useState<Phase>({ kind: "checking" });
  const [requesting, setRequesting] = useState(false);
  const [requested, setRequested] = useState(false);
  const sent = useRef<string | null>(null);

  // Gửi mỗi mã một lần, kể cả khi màn vẽ lại; quét mã khác thì đường dẫn đổi và gửi mã mới. Token vị trí dùng một lần và sống ngắn nên lấy ngay trước khi gửi.
  useEffect(() => {
    if (!code || sent.current === code) return;
    sent.current = code;
    setPhase({ kind: "checking" });
    setRequested(false);
    void (async () => {
      try {
        const [access, location] = await Promise.all([zaloAccessToken(), zaloLocationTokenOrNull()]);
        const result = await scanAttendance({ code, zaloAccessToken: access, locationToken: location ?? undefined, deviceId: deviceId() });
        setPhase({ kind: "done", result });
      } catch (e) {
        const refusal = describeScanRefusal(e);
        setPhase({ kind: "refused", refusal: e instanceof NotInZalo ? { ...refusal, text: NOT_IN_ZALO } : refusal });
      }
    })();
  }, [code]);

  const refusal = phase.kind === "refused" ? phase.refusal : null;
  const result = phase.kind === "done" ? phase.result : null;
  const checkIn = result?.action === "CheckIn";
  const warning = result?.messageCode === "MSG-LABOR-12";
  return <ManagePage title="Điểm danh" footer={<div className="sheet-actions">
    <Button fullWidth size="large" onClick={() => void scan()}>{refusal ? "Quét lại" : "Quét mã khác"}</Button>
    <Button fullWidth size="large" variant="secondary" onClick={() => navigate("/", { replace: true })}>Về trang chủ</Button>
  </div>}>
    <div className="card form" role="status">
      {!code ? <p>Không có mã điểm danh. Bấm Quét mã khác để quét mã của người phụ trách.</p>
        : result ? <>
          <div><Badge text={checkIn ? "Đã vào ca" : "Đã ra ca"} tone={warning ? "warning" : "success"} /></div>
          <p className="scan-result__line">{scanSuccessLine(result.planCode, clock(result.at), checkIn, result.distanceMeters)}</p>
          {warning && <p className="form__hint">Chưa có giờ vào: ngày này chưa tính công cho tới khi Chủ HTX ghi bù giờ vào.</p>}
          {result.warning && !warning && <p className="form__hint">{result.warning}</p>}
        </>
        : refusal ? <>
          <div><Badge text="Chưa điểm danh được" tone="danger" /></div>
          <p className="scan-result__line">{refusal.text}</p>
          {refusal.locationHelp && <Button fullWidth size="large" variant="secondary" onClick={() => void openZaloPermissionSetting()}>Mở cài đặt quyền vị trí</Button>}
          {requested
            ? <p className="status-note" role="status">Đã gửi yêu cầu chấm công. Người phụ trách hoặc Chủ HTX sẽ xem và duyệt.</p>
            : refusal.requestDraft
              ? <Button fullWidth size="large" onClick={() => setRequesting(true)}>Gửi yêu cầu chấm công</Button>
              : <p className="form__hint">Mã tự đổi sau vài chục giây: quét lại mã đang hiện, hoặc nhờ người phụ trách điểm danh hộ.</p>}
        </>
          : <p>Đang kiểm tra vị trí…</p>}
    </div>
    {refusal?.requestDraft && <ScanRequestSheet draft={refusal.requestDraft} visible={requesting} onClose={() => setRequesting(false)}
      onSent={() => { setRequesting(false); setRequested(true); }} />}
  </ManagePage>;
}
