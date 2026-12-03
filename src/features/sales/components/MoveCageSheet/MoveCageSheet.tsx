import type { WeighingSheetRow, WeighingSheetView } from "@/features/sales/models/LotWeighing";
import { useEffect, useState } from "react";
import { Button, Sheet } from "zmp-ui";

import { Chips } from "@/components/Chips/Chips";
import FormError from "@/components/FormError/FormError";
import { sheetCustomer } from "@/features/sales/utils/weighingSheets";
import { num } from "@/utils/format";
import "@/features/sales/styles/sales.scss";

/**
 * Chuyển một lồng đã cân sang phiếu khác của lô (chốt 03/12/2026): chọn lồng, chọn phiếu nhận. Lồng nhận số trống kế tiếp ở phiếu đó; hai phiếu phải hoàn tất lại và thương lái
 * đồng ý lại. Chuyển xong ở lại để chuyển lồng kế tiếp.
 */
export function MoveCageSheet({ visible, sheet, targets, busy, onClose, onMove }: {
  visible: boolean;
  sheet: WeighingSheetView;
  targets: WeighingSheetRow[];
  busy: boolean;
  onClose: () => void;
  onMove: (cageId: string, number: number, target: WeighingSheetRow) => Promise<boolean>;
}) {
  const [cageId, setCageId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setCageId("");
    setTargetId("");
    setError("");
  }, [visible]);

  const target = targets.find((t) => t.sheetId === targetId) ?? (targets.length === 1 ? targets[0] : undefined);
  const cage = sheet.cages.find((c) => c.id === cageId);

  const submit = async () => {
    if (!cage) return setError("Chọn lồng cần chuyển.");
    if (!target) return setError("Chọn phiếu nhận lồng.");
    if (await onMove(cage.id, cage.number, target)) setCageId("");
  };

  return (
    <Sheet visible={visible} onClose={() => { if (!busy) onClose(); }} autoHeight mask handler swipeToClose={!busy} maskClosable={!busy} title="Chuyển lồng sang phiếu khác">
      <div className="sheet-form form">
        {sheet.cages.length === 0 ? <p className="form__hint">Phiếu này không còn lồng nào.</p> : (
          <>
            <p className="sales-filter-label">Lồng cần chuyển</p>
            <Chips
              options={sheet.cages.map((c): [string, string] => [c.id, c.kg === null ? `Lồng ${c.number}` : `Lồng ${c.number} · ${num(c.kg, "kg")}`])}
              value={cageId}
              onChange={(id) => { setCageId(id); setError(""); }}
            />
            <p className="sales-filter-label">Chuyển sang phiếu</p>
            <Chips
              options={targets.map((t): [string, string] => [t.sheetId, `${sheetCustomer(t)}${t.orderCode ? ` · ${t.orderCode}` : ""} · ${t.code}`])}
              value={target?.sheetId ?? ""}
              onChange={(id) => { setTargetId(id); setError(""); }}
            />
            <p className="form__hint">Lồng nhận số trống kế tiếp ở phiếu kia. Phiếu đã hoàn tất thì phải hoàn tất lại, thương lái của phiếu phải đồng ý lại.</p>
            <FormError text={error} />
            <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void submit()}>{cage ? `Chuyển lồng ${cage.number}` : "Chuyển lồng"}</Button>
          </>
        )}
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onClose}>Đóng</Button>
      </div>
    </Sheet>
  );
}
