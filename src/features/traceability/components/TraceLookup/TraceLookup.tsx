import type { ProvenancePage } from "@/features/traceability/models/PublicOrigin";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Button, Icon, Input, useSnackbar } from "zmp-ui";

import { ProvenanceView } from "@/features/traceability/components/ProvenanceView/ProvenanceView";
import { publicOrigin } from "@/features/traceability/services/originService";
import { ApiError } from "@/services/errors";
import { scanQr, ScanUnavailable } from "@/services/zaloService";
import { errorText } from "@/utils/errorText";
import { originTokenFrom } from "@/utils/scanTargets";

/**
 * Ô dán mã truy xuất, nút quét QR và trang truy xuất của mã đó (`ProvenanceView`, cùng nội dung bản web). Không cần đăng nhập.
 * `initialToken`: tra ngay khi mở. Ô tra cứu tự nằm trong một thẻ; kết quả nằm dưới, gồm nhiều thẻ của nó.
 */
function TraceLookup({ initialToken }: { initialToken?: string }) {
  const [text, setText] = useState(initialToken ?? "");
  const [result, setResult] = useState<ProvenancePage | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);
  const { openSnackbar } = useSnackbar();

  const lookup = async (raw: string) => {
    const token = originTokenFrom(raw);
    if (!token) {
      setError("Mã chưa đúng. Hãy quét mã QR trên bao bì, hoặc dán nguyên đường link truy xuất.");
      setResult(null);
      return;
    }
    const id = ++latest.current;
    setBusy(true);
    setError("");
    try {
      const found = await publicOrigin(token);
      if (id === latest.current) setResult(found);
    } catch (err) {
      if (id !== latest.current) return;
      setResult(null);
      setError(err instanceof ApiError && err.status === 404
        ? "Không tìm thấy thông tin truy xuất của mã này. Mã có thể chưa được HTX công bố."
        : errorText(err));
    } finally {
      if (id === latest.current) setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void lookup(text);
  };

  useEffect(() => {
    if (initialToken) void lookup(initialToken);
    // Chỉ tra một lần khi mở từ mã QR; mã khác thì trang tạo lại component (key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onScan = async () => {
    try {
      const content = await scanQr();
      setText(originTokenFrom(content) ?? content);
      void lookup(content);
    } catch (err) {
      if (err instanceof ScanUnavailable && !err.insideZalo) {
        openSnackbar({ type: "info", text: "Chỉ quét được khi mở trong Zalo. Bạn có thể dán đường link truy xuất." });
      }
    }
  };

  return (
    <>
      <div className="card trace">
        {/* Quét QR là cách dễ nhất cho người lớn tuổi nên đặt lên đầu, dán đường link là cách dự phòng. */}
        <Button size="large" fullWidth prefixIcon={<Icon icon="zi-qrline" size={28} />} onClick={onScan}>
          Quét mã QR
        </Button>
        <p className="trace__or">hoặc dán đường link truy xuất</p>
        <form className="trace__form" onSubmit={onSubmit}>
          <Input
            label="Đường link hoặc mã truy xuất"
            size="large"
            placeholder="Dán đường link in kèm mã QR"
            value={text}
            onChange={(e) => setText(e.target.value)}
            errorText={error || undefined}
            status={error ? "error" : undefined}
            clearable
          />
          <Button htmlType="submit" size="large" variant="secondary" fullWidth className="trace__submit" loading={busy} disabled={busy}>
            Tra cứu
          </Button>
        </form>

        {busy && !result && (
          <div className="loading" role="status" aria-busy>
            <p className="loading__text">Đang tải...</p>
          </div>
        )}
      </div>
      {result && <ProvenanceView page={result} />}
    </>
  );
}

export default TraceLookup;
