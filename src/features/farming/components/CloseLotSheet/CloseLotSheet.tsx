import type { HarvestLot, LotCloseDraft } from "@/features/farming/models/HarvestLot";
import type { OpenAttendanceEmployee } from "@/features/farming/models/Seeding";
import { useEffect, useState } from "react";
import { Button, Input, Sheet } from "zmp-ui";

import { Chips } from "@/components/Chips/Chips";
import FormError from "@/components/FormError/FormError";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { closeError, LOT_LIMITS } from "@/features/farming/utils/harvestLotText";
import { openCrewNames } from "@/features/farming/utils/openCrew";
import { num, parseNumber } from "@/utils/format";

const REASONS: [LotCloseDraft["reason"], string][] = [["Unsold", "Không bán hết"], ["Spoiled", "Hư hỏng"]];

/**
 * Đóng lô (HARVEST-02): số kg còn lại không bán và lý do. Còn người thu chưa chấm công ra (`openCrew`) thì Chủ HTX nhập thêm lý do mới đóng được.
 */
export function CloseLotSheet({ lot, openCrew, busy, onClose, onConfirm }: {
  lot: HarvestLot | null; openCrew: OpenAttendanceEmployee[] | null; busy: boolean; onClose: () => void; onConfirm: (draft: LotCloseDraft) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<LotCloseDraft>({ leftover: "", reason: "Unsold", approvalReason: null });
  const [error, setError] = useState("");
  const remaining = lot ? Math.max(0, lot.figures.remainingKg) : 0;

  useEffect(() => {
    if (!lot) return;
    setDraft({ leftover: num(remaining), reason: "Unsold", approvalReason: null });
    setError("");
    // Chỉ đặt lại khi mở cho một lô khác, không phải mỗi lần lô được tải lại.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lot?.id]);

  const set = (patch: Partial<LotCloseDraft>) => { setDraft((d) => ({ ...d, ...patch })); setError(""); };

  const submit = async () => {
    const problem = closeError(draft) || (openCrew && !draft.approvalReason?.trim() ? "Nhập lý do vẫn đóng lô khi còn người chưa chấm công ra." : "");
    setError(problem);
    if (!problem && (await onConfirm(openCrew ? draft : { ...draft, approvalReason: null }))) onClose();
  };

  return (
    <Sheet visible={lot !== null} onClose={onClose} autoHeight mask handler swipeToClose title={`Đóng lô ${lot?.lotCode ?? ""}`}>
      <div className="sheet-form form">
        <p className="form__intro">Đóng rồi thì lô không bán nữa. Lô còn {num(remaining, "kg")}; số kg không bán được sẽ trừ khỏi kho.</p>
        <NumberInput label="Kg còn lại không bán" decimal value={draft.leftover} onChange={(leftover) => set({ leftover })} disabled={busy} helperText="Nhập 0 nếu đã bán hết." />
        {(parseNumber(draft.leftover) ?? 0) > 0 && <>
          <p className="sales-filter-label">Vì sao còn lại</p>
          <Chips options={REASONS} value={draft.reason} onChange={(reason) => set({ reason })} />
        </>}
        {openCrew && <>
          <p className="form__hint" role="alert">{openCrewNames(openCrew)} chưa chấm công ra. Chủ HTX vẫn đóng được lô, kèm lý do.</p>
          <Input.TextArea label="Lý do vẫn đóng (bắt buộc)" value={draft.approvalReason ?? ""} maxLength={LOT_LIMITS.reason} showCount disabled={busy}
            onChange={(e) => set({ approvalReason: e.target.value })} />
        </>}
        <FormError text={error} />
        <div className="sheet-actions">
          <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void submit()}>Đóng lô</Button>
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onClose}>Không, quay lại</Button>
        </div>
      </div>
    </Sheet>
  );
}
