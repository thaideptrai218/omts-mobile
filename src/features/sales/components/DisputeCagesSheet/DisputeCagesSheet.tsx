import type { DisputeCage, WeighingSheetView } from "@/features/sales/models/LotWeighing";
import { useEffect, useRef, useState } from "react";
import { Button, Checkbox, Input, Sheet } from "zmp-ui";

import FormError from "@/components/FormError/FormError";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { cageKg, kgText } from "@/features/sales/utils/cageSlots";
import { highlightedFirst, reportableNumbers, suggestedReports } from "@/features/sales/utils/weighingDisputes";
import { num } from "@/utils/format";
import "@/features/sales/styles/sales.scss";

/** Ghi chú một lồng tối đa bấy nhiêu ký tự, như server. */
const NOTE_MAX = 500;

type Choice = { kg: string; note: string };

/**
 * Thương lái báo lồng cân sai (chốt 02/12/2026): chọn một hay nhiều lồng mà một trong hai bên đã cân (kể cả lồng chỉ mình cân), mỗi lồng gửi số kg mình cân được (điền sẵn từ lồng cùng số mình
 * đã cân, sửa được, bắt buộc) và ghi chú (không bắt buộc). Lồng hai bên lệch, hoặc bạn đã cân mà HTX bỏ trống, được chọn sẵn và nằm trên cùng; bỏ chọn được. Bấm "Gửi cho HTX" thì trang mở
 * bước xác nhận rồi mới gửi. `session` đổi mỗi lần thương lái bấm "Báo lồng cân sai": chỉ lúc đó mới chọn sẵn lại; ẩn sheet để xác nhận rồi quay lại
 * sửa thì giữ nguyên lựa chọn đang làm.
 */
export function DisputeCagesSheet({ visible, session, sheet, busy, onClose, onSubmit }: {
  visible: boolean;
  session: number;
  sheet: WeighingSheetView;
  busy: boolean;
  onClose: () => void;
  onSubmit: (cages: DisputeCage[]) => void;
}) {
  const [picked, setPicked] = useState<Map<number, Choice>>(new Map());
  const [error, setError] = useState("");
  const [suggested, setSuggested] = useState<Map<number, string>>(new Map());
  const numbers = highlightedFirst(reportableNumbers(sheet).map((number) => ({ number })), suggested).map((c) => c.number);
  const ours = new Map(sheet.cages.map((c) => [c.number, c.kg]));
  const mine = new Map(sheet.traderCages.map((c) => [c.number, c.kg]));
  // Phiếu cân có thể được đọc lại khi sheet đang mở (lồng của thương lái vừa lưu): chỉ chọn sẵn lúc mở, không xóa lựa chọn đang làm.
  const latest = useRef(sheet);
  latest.current = sheet;

  // Mỗi lần mở mới: chọn sẵn các lồng hai bên lệch hoặc HTX bỏ trống, kg lấy từ lồng của thương lái.
  useEffect(() => {
    if (session === 0) return;
    const current = latest.current;
    const own = new Map(current.traderCages.map((c) => [c.number, c.kg]));
    const first = suggestedReports(current);
    setSuggested(new Map(first.map((number) => [number, ""])));
    setPicked(new Map(first.map((number) => [number, { kg: kgText(own.get(number)!), note: "" }])));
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
        <p className="form__hint">Chọn lồng HTX cân sai hoặc chưa cân, nhập số kg bạn cân được và ghi chú nếu cần. HTX sẽ cân lại, hoặc ghi lý do không đổi số, rồi gửi lại cho bạn.</p>
        {numbers.map((number) => {
          const entry = picked.get(number);
          const own = mine.get(number);
          return (
            <div key={number} className="dispute-pick">
              <Checkbox className="dispute-pick__check" value={number} checked={!!entry} disabled={busy}
                onChange={(e) => toggle(number, e.target.checked)}>
                Lồng {number}: HTX {!ours.has(number) ? "chưa cân" : ours.get(number) === null ? "đã cân" : num(ours.get(number), "kg")}{own !== undefined ? `, bạn ${num(own, "kg")}` : ", bạn chưa cân"}
              </Checkbox>
              {entry && (
                <div className="dispute-pick__fields">
                  <NumberInput label={`Số kg bạn cân được ở lồng ${number}`} value={entry.kg} onChange={(kg) => change(number, { kg })} decimal disabled={busy} />
                  <Input label="Ghi chú (không bắt buộc)" value={entry.note} maxLength={NOTE_MAX} disabled={busy}
                    onChange={(e) => change(number, { note: e.target.value })} />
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
