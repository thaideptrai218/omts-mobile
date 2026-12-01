import type { ClaimOfferDraft, QualityClaimOffer } from "@/features/claims/models/QualityClaim";
import { ReactNode, useEffect, useState } from "react";
import { Button, Icon, Input, Sheet } from "zmp-ui";

import FormError from "@/components/FormError/FormError";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { CLAIM_LIMITS } from "@/features/claims/services/claimService";
import { wholeVnd } from "@/features/finance/utils/financeText";
import { money } from "@/utils/format";

type Choice = "choose" | QualityClaimOffer;

const CHOICES: [Choice, string][] = [
  ["PriceCutWholeInvoice", "Đề nghị mức giảm khác"],
  ["ReturnAllGoods", "Đề nghị trả lại toàn bộ hàng"],
  ["choose", "Để thương lái chọn lại"],
];

/**
 * Chủ HTX chưa đồng ý mức giảm thương lái đề nghị và gửi lại phương án (BF-05.1): một mức giảm khác (lớn hơn 0, tối đa `maxAmount`, tức 50% tổng hóa đơn),
 * đề nghị trả hàng, hoặc để thương lái chọn lại. Thương lái vẫn chọn được cách khác. `onConfirm` trả true khi lưu xong để đóng sheet.
 */
export function ClaimOfferSheet({ visible, title, intro, confirmText, maxAmount, busy, onClose, onConfirm }: {
  visible: boolean; title: string; intro: ReactNode; confirmText: string; maxAmount: number; busy: boolean;
  onClose: () => void; onConfirm: (draft: ClaimOfferDraft) => Promise<boolean>;
}) {
  const [choice, setChoice] = useState<Choice>("PriceCutWholeInvoice");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  // Đóng là xóa lựa chọn, để lần mở sau không mang lựa chọn cũ.
  useEffect(() => {
    if (visible) return;
    setChoice("PriceCutWholeInvoice");
    setAmount("");
    setNote("");
    setError("");
  }, [visible]);

  const submit = async () => {
    const cut = choice === "PriceCutWholeInvoice" ? wholeVnd(amount) : null;
    if (choice === "PriceCutWholeInvoice" && (!cut || cut > maxAmount)) {
      setError(`Gõ số tiền giảm, lớn hơn 0 và tối đa ${money(maxAmount)} (50% tổng hóa đơn).`);
      return;
    }
    setError("");
    if (await onConfirm({ offer: choice === "choose" ? null : choice, amount: cut, note: note.trim() || null })) onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} autoHeight mask handler swipeToClose={!busy} maskClosable={!busy} title={title}>
      <div className="sheet-form form">
        <div className="form__intro">{intro}</div>
        <div className="claim-offers" role="radiogroup" aria-label="Phương án gửi thương lái">
          <p className="claim-offers__label">Phương án gửi thương lái</p>
          {CHOICES.map(([key, label]) => {
            const active = choice === key;
            return (
              <button key={key} type="button" role="radio" aria-checked={active} className={`claim-offer${active ? " is-active" : ""}`} disabled={busy}
                onClick={() => {
                  setChoice(key);
                  setError("");
                }}>
                <Icon icon={active ? "zi-radio-checked" : "zi-radio-unchecked"} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
        {choice === "PriceCutWholeInvoice" && (
          <NumberInput label="Số tiền giảm (đồng)" value={amount} onChange={setAmount} disabled={busy} helperText={`Tối đa ${money(maxAmount)}, tức 50% tổng hóa đơn.`} />
        )}
        <Input.TextArea label="Lời nhắn cho thương lái (không bắt buộc)" value={note} onChange={(e) => setNote(e.target.value)}
          maxLength={CLAIM_LIMITS.note} showCount disabled={busy} />
        <FormError text={error} />
        <div className="sheet-actions">
          <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void submit()}>{confirmText}</Button>
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onClose}>Không, quay lại</Button>
        </div>
      </div>
    </Sheet>
  );
}
