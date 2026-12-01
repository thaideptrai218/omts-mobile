import type { DisputeCage, LotWeighingSheet } from "@/features/sales/models/LotWeighing";
import { useEffect, useRef, useState } from "react";
import { Button, Checkbox, Input, Sheet } from "zmp-ui";

import FormError from "@/components/FormError/FormError";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { cageKg } from "@/features/sales/services/lotWeighingService";
import { kgGap } from "@/features/sales/utils/cageSlots";
import { num } from "@/utils/format";
import "@/features/sales/styles/sales.scss";

/** Ghi chú một lồng tối đa bấy nhiêu ký tự, như server. */
const NOTE_MAX = 500;

type Choice = { kg: string; note: string };

/** "48,5" để điền sẵn ô kg: dấu phẩy thập phân như người dùng gõ. */
const kgText = (kg: number) => String(kg).replace(".", ",");

/**
 * Thương lái báo lồng cân sai (chốt 02/12/2026): chọn một hay nhiều lồng HTX đã cân, mỗi lồng gửi số kg mình cân được (điền sẵn từ lồng cùng số mình
 * đã cân, sửa được, bắt buộc) và ghi chú (không bắt buộc). Lồng hai bên lệch được chọn sẵn để đỡ bấm; bỏ chọn được. Bấm "Gửi cho HTX" thì trang mở
 * bước xác nhận rồi mới gửi. `session` đổi mỗi lần thương lái bấm "Báo lồng cân sai": chỉ lúc đó mới chọn sẵn lại; ẩn sheet để xác nhận rồi quay lại
 * sửa thì giữ nguyên lựa chọn đang làm.
 */
export function DisputeCagesSheet({ visible, session, sheet, busy, onClose, onSubmit }: {
  visible: boolean;
  session: number;
  sheet: LotWeighingSheet;
  busy: boolean;
  onClose: () => void;
  onSubmit: (cages: DisputeCage[]) => void;
}) {
  const [picked, setPicked] = useState<Map<number, Choice>>(new Map());
  const [error, setError] = useState("");
  const cages = [...sheet.cages].sort((a, b) => a.number - b.number);
  const mine = new Map(sheet.traderCages.map((c) => [c.number, c.kg]));
  // Phiếu cân có thể được đọc lại khi sheet đang mở (lồng của thương lái vừa lưu): chỉ chọn sẵn lúc mở, không xóa lựa chọn đang làm.
  const latest = useRef(sheet);
  latest.current = sheet;

  // Mỗi lần mở mới: chọn sẵn các lồng hai bên lệch, kg lấy từ lồng của thương lái.
  useEffect(() => {
    if (session === 0) return;
    const current = latest.current;
    const own = new Map(current.traderCages.map((c) => [c.number, c.kg]));
    setPicked(new Map(current.cages
      .filter((c) => own.has(c.number) && kgGap(c.kg, own.get(c.number)!))
      .map((c) => [c.number, { kg: kgText(own.get(c.number)!), note: "" }])));
    setError("");
  }, [session]);

  const toggle = (number: number, on: boolean) => {
    setPicked((current) => {
      const next = new Map(current);
      if (on) next.set(number, { kg: mine.has(number) ? kgText(mine.get(number)!) : "", note: "" });
      else next.delete(number);
      return next;
    });
    setError("");
  };

  const change = (number: number, patch: Partial<Choice>) =>
    setPicked((current) => new Map(current).set(number, { ...(current.get(number) ?? { kg: "", note: "" }), ...patch }));

  const submit = () => {
    if (picked.size === 0) {
      setError("Chọn ít nhất một lồng cân sai.");
      return;
    }
    const result: DisputeCage[] = [];
    for (const [number, entry] of [...picked].sort((a, b) => a[0] - b[0])) {
      const kg = cageKg(entry.kg);
      if (kg === null) {
        setError(`Lồng ${number}: nhập số kg bạn cân được, lớn hơn 0, tối đa 3 số sau dấu phẩy (ví dụ 45,5).`);
        return;
      }
      result.push({ number, kg, note: entry.note.trim() || null });
    }
    onSubmit(result);
  };

  return (
    <Sheet visible={visible} onClose={() => { if (!busy) onClose(); }} autoHeight mask handler title="Báo lồng cân sai">
      <div className="sheet-form form dispute-sheet">
        <p className="form__hint">Chọn lồng HTX cân sai, nhập số kg bạn cân được và ghi chú nếu cần. HTX sẽ cân lại hoặc giữ số kèm lý do rồi gửi lại cho bạn.</p>
        {cages.map((cage) => {
          const entry = picked.get(cage.number);
          const own = mine.get(cage.number);
          return (
            <div key={cage.id} className="dispute-pick">
              <Checkbox className="dispute-pick__check" value={cage.number} checked={!!entry} disabled={busy}
                onChange={(e) => toggle(cage.number, e.target.checked)}>
                Lồng {cage.number}: HTX {num(cage.kg, "kg")}{own !== undefined ? `, bạn ${num(own, "kg")}` : ", bạn chưa cân"}
              </Checkbox>
              {entry && (
                <div className="dispute-pick__fields">
                  <NumberInput label={`Số kg bạn cân được ở lồng ${cage.number}`} value={entry.kg} onChange={(kg) => change(cage.number, { kg })} decimal disabled={busy} />
                  <Input label="Ghi chú (không bắt buộc)" value={entry.note} maxLength={NOTE_MAX} disabled={busy}
                    onChange={(e) => change(cage.number, { note: e.target.value })} />
                </div>
              )}
            </div>
          );
        })}
        <FormError text={error} />
        <Button fullWidth size="large" disabled={busy} onClick={submit}>Gửi cho HTX ({num(picked.size, "lồng")})</Button>
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onClose}>Đóng</Button>
      </div>
    </Sheet>
  );
}
