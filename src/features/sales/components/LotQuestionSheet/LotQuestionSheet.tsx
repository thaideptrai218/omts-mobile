import type { ThrownAwayLotAnswer, ThrownAwayLotQuestion } from "@/features/sales/models/SalesReturn";
import { Button, Sheet } from "zmp-ui";

import { num } from "@/utils/format";

/**
 * MSG-HARVEST-02: hàu trả về của lô sẽ bỏ đi mà lô còn đang bán. Còn bán tiếp, hoặc đóng lô ngay; đóng lô mà còn hàu chưa bán thì chọn lý do
 * (không bán được hay hư hỏng), phần còn lại tính là hao.
 */
export function LotQuestionSheet({ question, busy, onClose, onAnswer }: {
  question: ThrownAwayLotQuestion | null; busy: boolean; onClose: () => void; onAnswer: (a: ThrownAwayLotAnswer) => void;
}) {
  const q = question;
  const close = (reason: "Unsold" | "Spoiled" | null) =>
    q && onAnswer({ harvestLotId: q.harvestLotId, stillForSale: false, leftoverKg: q.remainingKg > 0 ? q.remainingKg : null, closeReason: reason });
  return (
    <Sheet visible={q !== null} onClose={onClose} autoHeight mask handler swipeToClose={!busy} maskClosable={!busy} title={q ? `Lô ${q.lotCode} còn bán tiếp không?` : ""}>
      {q && (
        <div className="sheet-form form">
          <p className="form__intro">
            {num(q.discardedKg, "kg")} hàu trả về của lô {q.lotCode} sẽ bỏ đi. Lô này còn {num(q.remainingKg, "kg")} đang bán. Còn bán tiếp, hay đóng lô ngay?
          </p>
          <div className="sheet-actions">
            <Button fullWidth size="large" disabled={busy} onClick={() => onAnswer({ harvestLotId: q.harvestLotId, stillForSale: true, leftoverKg: null, closeReason: null })}>
              Còn bán tiếp
            </Button>
            {q.remainingKg > 0 ? (
              <>
                <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => close("Unsold")}>Đóng lô: phần còn lại không bán được</Button>
                <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => close("Spoiled")}>Đóng lô: phần còn lại bị hư</Button>
              </>
            ) : (
              <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => close(null)}>Đóng lô</Button>
            )}
            <Button fullWidth size="large" variant="tertiary" disabled={busy} onClick={onClose}>Quay lại</Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
