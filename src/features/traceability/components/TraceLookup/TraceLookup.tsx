import type { ProvenancePage } from "@/features/traceability/models/PublicOrigin";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Button, Icon, Input, useSnackbar } from "zmp-ui";

import { ProvenanceView } from "@/features/traceability/components/ProvenanceView/ProvenanceView";
import { lookupInvoiceOrigin, publicOrigin } from "@/features/traceability/services/originService";
import { traceLookupTarget } from "@/features/traceability/utils/traceLookup";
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

  const lookup = async (raw: string, qrOnly = false) => {
    const id = ++latest.current;
    const target = traceLookupTarget(raw);
    if (!target || (qrOnly && target.kind !== "origin")) {
      setBusy(false);
      setError("Mã chưa đúng. Hãy nhập mã hóa đơn, dán đường link truy xuất hoặc quét mã QR.");
      setResult(null);
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    let resolvingInvoice = target.kind === "invoice";
    try {
      const token = target.kind === "origin" ? target.token : (await lookupInvoiceOrigin(target.code)).qrToken;
      resolvingInvoice = false;
      if (id !== latest.current) return;
      const found = await publicOrigin(token);
      if (id === latest.current) setResult(found);
    } catch (err) {
      if (id !== latest.current) return;
      setResult(null);
      if (resolvingInvoice && err instanceof ApiError && err.status === 429) {
        setError("Bạn đã tra cứu quá nhiều lần. Vui lòng đợi một phút rồi thử lại.");
      } else if (err instanceof ApiError && err.status === 404) {
        setError(resolvingInvoice
          ? "Không tìm thấy hóa đơn có mã này. Vui lòng kiểm tra lại mã in trên hóa đơn."
          : "Không tìm thấy thông tin truy xuất của mã này. Mã có thể chưa được HTX công bố.");
      } else {
        setError(errorText(err));
      }
    } finally {
      if (id === latest.current) setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!busy) void lookup(text);
  };

  useEffect(() => {
    if (initialToken) void lookup(initialToken, true);
    // Chỉ tra một lần khi mở từ mã QR; mã khác thì trang tạo lại component (key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onScan = async () => {
    try {
      const content = await scanQr();
      setText(originTokenFrom(content) ?? content);
      void lookup(content, true);
    } catch (err) {
      if (err instanceof ScanUnavailable && !err.insideZalo) {
        openSnackbar({ type: "info", text: "Chỉ quét được khi mở trong Zalo. Bạn có thể nhập mã hóa đơn hoặc dán đường link truy xuất." });
      }
    }
  };

  return (
    <>
      <div className="card trace">
        {/* Giữ nút quét ở đầu thẻ để người dùng dễ tìm. */}
        <Button size="large" fullWidth prefixIcon={<Icon icon="zi-qrline" size={28} />} disabled={busy} onClick={onScan}>
          Quét mã QR
        </Button>
        <p className="trace__or">hoặc nhập mã hóa đơn, dán đường link truy xuất</p>
        <form className="trace__form" onSubmit={onSubmit}>
          <Input
            label="Mã hóa đơn, mã QR hoặc đường link truy xuất"
            size="large"
            placeholder="Ví dụ HD000001"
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
