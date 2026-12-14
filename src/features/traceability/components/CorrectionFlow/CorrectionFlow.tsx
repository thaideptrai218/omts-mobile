import type { CorrectionChange, TraceCorrected, TraceCorrectionPreview } from "@/features/traceability/models/TraceCorrection";
import type { ReactNode } from "react";
import { useState } from "react";
import { Button, Input, useNavigate, useSnackbar } from "zmp-ui";

import { Empty } from "@/components/Empty/Empty";
import FormError from "@/components/FormError/FormError";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { CORRECTION_REASON_LIMIT, previewChanges, reasonError } from "@/features/traceability/utils/traceCorrection";
import { useAction } from "@/hooks/useAction";

/**
 * Hai bước chung của sửa dữ liệu truy xuất (TRACE-03): điền phiếu kèm lý do, rồi xem giá trị trước và sau mà máy chủ đã kiểm tra mới lưu. Quản lý vùng
 * xác nhận Chủ HTX đã đồng ý là dữ liệu sai (MSG-TRACE-04).
 */
export function CorrectionFlow({ title, problem, reason, onReason, preview, save, extraChanges, children }: {
  title: string;
  /** Lỗi của phiếu trước khi gửi; chuỗi rỗng là hợp lệ. */
  problem: () => string;
  reason: string;
  onReason: (reason: string) => void;
  preview: () => Promise<TraceCorrectionPreview>;
  save: (ownerApproved: boolean) => Promise<TraceCorrected>;
  /** Thay đổi máy chủ không xem trước được (nhật ký nuôi, ảnh mới). */
  extraChanges: CorrectionChange[];
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const { openSnackbar } = useSnackbar();
  const { busy, run } = useAction();
  const [reviewed, setReviewed] = useState<TraceCorrectionPreview | null>(null);
  const [error, setError] = useState("");

  const review = async () => {
    const found = problem() || reasonError(reason);
    setError(found);
    if (found || busy) return;
    const result = await run(preview);
    if (result) setReviewed(result);
  };

  const confirm = async () => {
    if (!reviewed) return;
    const saved = await run(() => save(reviewed.needsOwnerApproval));
    if (!saved) return;
    const published = saved.affectedPublishedLotCodes;
    openSnackbar({ text: published.length ? `Đã lưu. Trang nguồn gốc của lô ${published.join(", ")} đã đổi theo.` : "Đã lưu bản sửa.", type: "success", duration: 5000 });
    navigate(-1);
  };

  if (!reviewed) {
    return <ManagePage title={title} footer={<Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void review()}>Xem lại thay đổi</Button>}>
      {children}
      <div className="card form">
        <Input.TextArea label="Lý do sửa (bắt buộc)" value={reason} maxLength={CORRECTION_REASON_LIMIT} showCount disabled={busy} onChange={(e) => { onReason(e.target.value); setError(""); }} />
        <FormError text={error} />
      </div>
    </ManagePage>;
  }

  const changes = [...previewChanges(reviewed), ...extraChanges];
  const lots = reviewed.affectedLots.map((lot) => lot.lotCode);
  return <ManagePage title="Xem lại thay đổi" onBack={() => setReviewed(null)} footer={<div className="sheet-actions">
    {changes.length > 0 && <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void confirm()}>{reviewed.needsOwnerApproval ? "Chủ HTX đã đồng ý, lưu" : "Lưu bản sửa"}</Button>}
    <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setReviewed(null)}>Quay lại sửa tiếp</Button>
  </div>}>
    {changes.length ? <>
      <Section title="Giá trị sẽ đổi">
        <Rows>{changes.map((c) => <Row key={c.label} title={c.label} meta={<><span>Trước: {c.before}</span><br /><b>Sau: {c.after}</b></>} />)}</Rows>
      </Section>
      {lots.length > 0 && <p className="form__hint">Thông tin nguồn gốc của lô {lots.join(", ")} đổi theo.</p>}
      {reviewed.affectedPublishedLotCodes.length > 0 && <p className="form__hint" role="alert">
        Lô {reviewed.affectedPublishedLotCodes.join(", ")} đã công bố: người mua quét mã sẽ thấy dữ liệu đã sửa ngay sau khi lưu.
      </p>}
      <p className="form__intro">{reviewed.needsOwnerApproval ? "Chủ HTX đã trực tiếp đồng ý là dữ liệu đang có bị sai và cần sửa?" : "Bạn có chắc muốn sửa dữ liệu truy xuất này?"}</p>
    </> : <Empty icon="zi-edit" title="Chưa có thay đổi nào" text="Quay lại và sửa ít nhất một mục." />}
  </ManagePage>;
}
