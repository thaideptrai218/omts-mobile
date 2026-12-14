import type { LaneAction, LaneActionDraft, LaneMaterialDraft } from "@/features/farming/models/Lane";
import { useEffect, useState } from "react";
import { Button, Input, Select, Sheet } from "zmp-ui";

import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { PhotoField } from "@/components/PhotoField/PhotoField";
import { laneStock } from "@/features/farming/services/laneService";
import { LANE_ACTION_TEXT, LANE_LIMITS, laneActionError } from "@/features/farming/utils/laneText";
import { useLoad } from "@/hooks/useLoad";
import { num } from "@/utils/format";

const INTRO: Record<LaneAction, string> = {
  damage: "Luống hỏng thì không thả giống, không thu hoạch được cho tới khi sửa xong.",
  repair: "Luống trở lại trạng thái trước khi hỏng. Vật tư đã dùng sẽ trừ khỏi kho.",
  stop: "Luống không còn dùng để thả giống và thu hoạch.",
  restore: "Luống lại dùng được cho lần nuôi sau. Vật tư đã dùng sẽ trừ khỏi kho.",
};

const REASON_LABEL: Record<LaneAction, string> = {
  damage: "Hỏng khi nào, thế nào (bắt buộc)", repair: "Đã sửa gì (không bắt buộc)", stop: "Lý do ngừng dùng (bắt buộc)", restore: "Lý do dùng lại (không bắt buộc)",
};

const empty = (): LaneActionDraft => ({ reason: "", photos: [], materials: [] });

/** Phiếu báo hỏng, sửa, ngừng dùng hay dùng lại một luống. */
export function LaneActionSheet({ action, hasSeed, busy, onClose, onConfirm }: {
  action: LaneAction | null; hasSeed: boolean; busy: boolean; onClose: () => void; onConfirm: (draft: LaneActionDraft) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<LaneActionDraft>(empty);
  const [error, setError] = useState("");
  const usesStock = action === "repair" || action === "restore";
  const stock = useLoad(() => (usesStock ? laneStock() : Promise.resolve([])), [usesStock]);

  useEffect(() => { setDraft(empty()); setError(""); }, [action]);

  const set = (patch: Partial<LaneActionDraft>) => { setDraft((d) => ({ ...d, ...patch })); setError(""); };
  const setLine = (index: number, patch: Partial<LaneMaterialDraft>) => set({ materials: draft.materials.map((m, i) => (i === index ? { ...m, ...patch } : m)) });

  const submit = async () => {
    if (!action) return;
    const problem = laneActionError(action, draft, stock.data ?? []);
    setError(problem);
    if (!problem && (await onConfirm(draft))) onClose();
  };

  return (
    <Sheet visible={action !== null} onClose={onClose} autoHeight mask handler swipeToClose title={action ? LANE_ACTION_TEXT[action] : ""}>
      {action && <div className="sheet-form form">
        <p className="form__intro">{INTRO[action]}</p>
        {action === "stop" && hasSeed && <p className="form__hint" role="alert">Luống đang có giống: giống trên luống được ghi là mất, và luống coi như đã kết thúc khi đóng chu kỳ.</p>}
        <Input.TextArea label={REASON_LABEL[action]} value={draft.reason} maxLength={LANE_LIMITS.reason} showCount disabled={busy} onChange={(e) => set({ reason: e.target.value })} />
        {action === "damage" && <PhotoField label="Ảnh hiện trường (bắt buộc)." photos={draft.photos} max={LANE_LIMITS.photos} disabled={busy} onChange={(photos) => set({ photos })} />}
        {usesStock && <Loadable data={stock.data} error={stock.error} reload={() => void stock.reload()}>{(items) => items.length === 0
          ? <p className="form__hint">Kho không còn vật tư nào. Nếu có dùng vật tư, ghi phiếu nhập trước rồi mới ghi sửa luống.</p>
          : <>
            {draft.materials.map((line, i) => {
              const item = items.find((s) => s.id === line.itemId);
              return <div key={i} className="form">
                <Select label={`Vật tư ${i + 1}`} value={line.itemId || undefined} closeOnSelect disabled={busy} placeholder="Chọn vật tư" onChange={(v) => setLine(i, { itemId: String(v) })}>
                  {items.filter((s) => s.id === line.itemId || !draft.materials.some((m) => m.itemId === s.id))
                    .map((s) => <Select.Option key={s.id} value={s.id} title={`${s.name} · còn ${num(s.onHand, s.unit)}`} />)}
                </Select>
                <NumberInput label={`Số lượng${item ? ` (${item.unit})` : ""}`} decimal value={line.quantity} disabled={busy} onChange={(quantity) => setLine(i, { quantity })} />
                <Button fullWidth variant="tertiary" type="danger" disabled={busy} onClick={() => set({ materials: draft.materials.filter((_, j) => j !== i) })}>Bỏ vật tư này</Button>
              </div>;
            })}
            {draft.materials.length < items.length && <Button fullWidth size="large" variant="secondary" disabled={busy}
              onClick={() => set({ materials: [...draft.materials, { itemId: "", quantity: "" }] })}>Thêm vật tư đã dùng</Button>}
          </>}</Loadable>}
        <FormError text={error} />
        <div className="sheet-actions">
          <Button fullWidth size="large" type={action === "stop" ? "danger" : "highlight"} loading={busy} disabled={busy} onClick={() => void submit()}>{LANE_ACTION_TEXT[action]}</Button>
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onClose}>Không, quay lại</Button>
        </div>
      </div>}
    </Sheet>
  );
}
