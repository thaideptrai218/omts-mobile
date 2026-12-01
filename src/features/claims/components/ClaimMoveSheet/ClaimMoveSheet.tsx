import type { ClaimMoveDraft } from "@/features/claims/models/QualityClaim";
import { ReactNode, useEffect, useState } from "react";
import { Button, Input, Sheet } from "zmp-ui";

import FormError from "@/components/FormError/FormError";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { CLAIM_LIMITS } from "@/features/claims/services/claimService";
import { wholeVnd } from "@/features/finance/utils/financeText";
import { money } from "@/utils/format";

/**
 * Hỏi lại trước một bước trao đổi không sửa được (BF-05.1), kèm lời nhắn không bắt buộc. Có `maxAmount` thì thêm ô số tiền giảm (bắt buộc, lớn hơn 0,
 * tối đa `maxAmount`, tức 50% tổng hóa đơn), dùng khi thương lái đề nghị giảm giá. `onConfirm` trả true khi lưu xong để đóng sheet.
 */
export function ClaimMoveSheet({ visible, title, intro, confirmText, danger = false, maxAmount = null, busy, onClose, onConfirm }: {
  visible: boolean; title: string; intro: ReactNode; confirmText: string; danger?: boolean; maxAmount?: number | null; busy: boolean;
  onClose: () => void; onConfirm: (draft: ClaimMoveDraft) => Promise<boolean>;
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (visible) return;
    setAmount("");
    setNote("");
    setError("");
  }, [visible]);

  const submit = async () => {
    const cut = maxAmount !== null ? wholeVnd(amount) : null;
    if (maxAmount !== null && (!cut || cut > maxAmount)) {
      setError(`Gõ số tiền giảm, lớn hơn 0 và tối đa ${money(maxAmount)} (50% tổng hóa đơn).`);
      return;
    }
    setError("");
    if (await onConfirm({ amount: cut, note: note.trim() || null })) onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} autoHeight mask handler swipeToClose={!busy} maskClosable={!busy} title={title}>
      <div className="sheet-form form">
        <div className="form__intro">{intro}</div>
        {maxAmount !== null && (
          <NumberInput label="Số tiền giảm cả hóa đơn (đồng)" value={amount} onChange={setAmount} disabled={busy} helperText={`Tối đa ${money(maxAmount)}, tức 50% tổng hóa đơn.`} />
        )}
        <Input.TextArea label="Lời nhắn (không bắt buộc)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={CLAIM_LIMITS.note} showCount disabled={busy} />
        <FormError text={error} />
        <div className="sheet-actions">
          <Button fullWidth size="large" type={danger ? "danger" : undefined} loading={busy} disabled={busy} onClick={() => void submit()}>{confirmText}</Button>
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onClose}>Không, quay lại</Button>
        </div>
      </div>
    </Sheet>
  );
}
