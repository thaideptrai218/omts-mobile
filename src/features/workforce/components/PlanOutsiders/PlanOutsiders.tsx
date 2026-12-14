import type { PlanOutsider, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { useState } from "react";
import { Button, Input, Sheet } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import FormError from "@/components/FormError/FormError";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { Section } from "@/components/Section/Section";
import { OutsiderPaySheet } from "@/features/workforce/components/OutsiderPaySheet/OutsiderPaySheet";
import { addPlanOutsider, editPlanOutsider, removePlanOutsider } from "@/features/workforce/services/workDayPlanService";
import { isOpenPlan } from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";
import { money, parseNumber } from "@/utils/format";
import "@/features/workforce/styles/workforce.scss";

type Draft = { people: string; rate: string; payee: string; note: string };
const EMPTY: Draft = { people: "1", rate: "", payee: "", note: "" };
const MAX_PEOPLE = 500;

/**
 * Người thuê ngoài (không có trong bảng lương): số người, tiền công mỗi buổi, người nhận tiền. Họ được tính vào số người cần.
 * Chủ HTX hoặc Kế toán trả tiền từng dòng (máy chủ lập phiếu chi đúng thành tiền); dòng đã trả thì không sửa hay xóa được.
 */
export function PlanOutsiders({ plan, onPlan }: { plan: WorkDayPlan; onPlan: (plan: WorkDayPlan) => void }) {
  const { busy, run } = useAction();
  /** null: đóng; "new": thêm dòng mới; một dòng: đang sửa dòng đó. */
  const [editing, setEditing] = useState<"new" | PlanOutsider | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<PlanOutsider | null>(null);
  const [paying, setPaying] = useState<PlanOutsider | null>(null);
  const canPay = plan.allowed.canPayOutsiders && plan.status !== "Cancelled";
  const outsiders = plan.outsiders ?? [];
  const staff = plan.allowed.canStaff && isOpenPlan(plan);
  const set = (patch: Partial<Draft>) => { setDraft(d => ({ ...d, ...patch })); setError(""); };

  const open = (target: "new" | PlanOutsider) => {
    setDraft(target === "new" ? EMPTY : { people: String(target.people), rate: String(target.ratePerSession), payee: target.payeeName ?? "", note: target.note ?? "" });
    setError("");
    setEditing(target);
  };
  const save = async () => {
    const people = parseNumber(draft.people);
    const rate = parseNumber(draft.rate);
    if (people === null || !Number.isInteger(people) || people < 1 || people > MAX_PEOPLE) { setError(`Số người từ 1 đến ${MAX_PEOPLE}.`); return; }
    if (rate === null || !Number.isInteger(rate) || rate < 0) { setError("Tiền công mỗi buổi là số tiền nguyên, không âm."); return; }
    const body = { people, ratePerSession: rate, payeeName: draft.payee.trim() || null, note: draft.note.trim() || null };
    const target = editing;
    const updated = await run(() => target && target !== "new" ? editPlanOutsider(plan.id, target.id, target.rowVersion, body) : addPlanOutsider(plan.id, body),
      target === "new" ? "Đã thêm người thuê ngoài." : "Đã sửa dòng người thuê ngoài.");
    if (!updated) return;
    onPlan(updated);
    setEditing(null);
  };
  const remove = async () => {
    const target = removing;
    if (!target) return;
    const updated = await run(() => removePlanOutsider(plan.id, target.id), "Đã xóa dòng người thuê ngoài.");
    setRemoving(null);
    if (updated) onPlan(updated);
  };

  return <Section title="Người thuê ngoài">
    {outsiders.length
      ? <div className="workforce-cards">{outsiders.map(o => <div className="card form" key={o.id}>
        <p className="block__title">{o.people} người · {money(o.ratePerSession)} mỗi buổi</p>
        <div><Badge text={o.paid ? "Đã trả tiền" : "Chưa trả tiền"} tone={o.paid ? "success" : "warning"} /></div>
        <p>Thành tiền: {money(o.amount)}{o.payeeName ? ` · nhận: ${o.payeeName}` : ""}</p>
        {o.note && <p className="form__hint">{o.note}</p>}
        {o.paid && o.cashVoucherCode && <p className="form__hint">Phiếu chi {o.cashVoucherCode}</p>}
        {staff && !o.paid && <div className="action-row">
          <Button size="large" variant="secondary" disabled={busy} onClick={() => open(o)}>Sửa</Button>
          <Button size="large" variant="secondary" disabled={busy} onClick={() => setRemoving(o)}>Xóa</Button>
        </div>}
        {canPay && !o.paid && o.amount > 0 && <Button fullWidth size="large" disabled={busy} onClick={() => setPaying(o)}>Trả tiền {money(o.amount)}</Button>}
      </div>)}</div>
      : <p className="form__hint">Chưa có người thuê ngoài.</p>}
    {!canPay && outsiders.some(o => !o.paid) && <p className="form__hint">Chủ HTX hoặc Kế toán trả tiền công cho người thuê ngoài.</p>}
    {staff && <div className="button-stack"><Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => open("new")}>Thêm người thuê ngoài</Button></div>}

    <Sheet visible={editing !== null} onClose={() => { if (!busy) setEditing(null); }} autoHeight mask handler title={editing === "new" ? "Thêm người thuê ngoài" : "Sửa người thuê ngoài"}>
      <div className="sheet-form form workforce-sheet">
        <NumberInput label="Số người (bắt buộc)" value={draft.people} disabled={busy} onChange={people => set({ people })} />
        <NumberInput label="Tiền công mỗi buổi, đồng (bắt buộc)" value={draft.rate} disabled={busy} onChange={rate => set({ rate })} />
        <Input size="large" label="Người nhận tiền (không bắt buộc)" value={draft.payee} maxLength={200} disabled={busy} onChange={e => set({ payee: e.target.value })} />
        <Input.TextArea label="Ghi chú (không bắt buộc)" value={draft.note} maxLength={500} disabled={busy} onChange={e => set({ note: e.target.value })} />
        <FormError text={error} />
        <div className="sheet-actions">
          <Button fullWidth size="large" disabled={busy} loading={busy} onClick={() => void save()}>{editing === "new" ? "Thêm" : "Lưu thay đổi"}</Button>
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setEditing(null)}>Không, quay lại</Button>
        </div>
      </div>
    </Sheet>
    <ConfirmSheet visible={removing !== null} danger busy={busy} title="Xóa dòng người thuê ngoài?"
      message={<p>Xóa {removing?.people} người thuê ngoài khỏi kế hoạch? Kế hoạch có thể thành chưa đủ người.</p>}
      confirmText="Xóa" cancelText="Không, giữ lại" onClose={() => { if (!busy) setRemoving(null); }} onConfirm={() => void remove()} />
    <OutsiderPaySheet planId={plan.id} outsider={paying} onClose={() => setPaying(null)} onPaid={updated => { setPaying(null); onPlan(updated); }} />
  </Section>;
}
