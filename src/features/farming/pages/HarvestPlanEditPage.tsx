import type { EligibleRaft, HarvestPlan, HarvestPlanLineDraft, PlanOrderNeeds } from "@/features/farming/models/HarvestPlan";
import { useState } from "react";
import { Button, Input, useNavigate, useParams } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import DateField from "@/components/DateField/DateField";
import { Empty } from "@/components/Empty/Empty";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Section } from "@/components/Section/Section";
import { HarvestLineEditor } from "@/features/farming/components/HarvestLineEditor/HarvestLineEditor";
import { HarvestOrderList } from "@/features/farming/components/HarvestOrderList/HarvestOrderList";
import { eligibleRafts, getHarvestPlan, harvestPlanFormError, planOrderNeeds, raftFitsOrder, updateHarvestPlan, vnDayTime } from "@/features/farming/services/harvestPlanService";
import { gapText, mergeNeeds, needText } from "@/features/farming/utils/harvestNeeds";
import { editPlanBody, lockedLine, PLAN_NOTE_LIMIT, planLineDraft } from "@/features/farming/utils/harvestPlanEdit";
import { lineLabel, newHarvestLineDraft } from "@/features/farming/utils/harvestPlanText";
import { MAX_PLAN_ORDERS } from "@/features/farming/utils/harvestTrip";
import NativePicker from "@/features/workforce/components/NativePicker/NativePicker";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { num, parseNumber } from "@/utils/format";

/**
 * Sửa kế hoạch thu hoạch đang mở: giờ thu, các đơn, từng bè (bè, số lồng, số người, người phụ trách, ghi chú) và ghi chú chung. Bè đã ghi lô hoặc đã bỏ luống
 * không sửa được. Máy chủ quyết định ai được sửa (`allowedActions`).
 */
export default function HarvestPlanEditPage() {
  const { id = "" } = useParams();
  const loaded = useLoad(async () => {
    const plan = await getHarvestPlan(id);
    const [{ rafts }, needs] = await Promise.all([eligibleRafts(), planOrderNeeds(plan)]);
    return { plan, rafts, needs };
  }, [id]);
  return (
    <ManagePage title={loaded.data ? `Sửa kế hoạch ${loaded.data.plan.code}` : "Sửa kế hoạch thu hoạch"}>
      <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>
        {({ plan, rafts, needs }) => plan.allowedActions.includes("Edit")
          ? <EditForm key={plan.rowVersion} plan={plan} rafts={rafts} needs={needs} />
          : <Empty icon="zi-lock" title="Không sửa được kế hoạch này" text="Kế hoạch đã xong, đã hủy hoặc bạn không có quyền sửa." />}
      </Loadable>
    </ManagePage>
  );
}

function EditForm({ plan, rafts, needs }: { plan: HarvestPlan; rafts: EligibleRaft[]; needs: PlanOrderNeeds }) {
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const start = vnDayTime(plan.plannedAt);
  const [day, setDay] = useState(start.day);
  const [time, setTime] = useState(start.time);
  const [note, setNote] = useState(plan.note ?? "");
  const [drafts, setDrafts] = useState(needs.drafts);
  const [lines, setLines] = useState<HarvestPlanLineDraft[]>(() => [...plan.lines].sort((a, b) => a.lineNumber - b.lineNumber).map(planLineDraft));
  const [error, setError] = useState("");
  // Đơn đã xong hoặc đã hủy không quy ra lồng được nữa, luôn giữ trong kế hoạch.
  const kept = plan.orders.filter((o) => !needs.drafts.some((d) => d.salesOrder.id === o.id));
  const orderIds = [...kept.map((o) => o.id), ...drafts.map((d) => d.salesOrder.id)];
  // Bè đang có trong kế hoạch có thể không còn trong danh sách bè thu được (đã ghi lô), vẫn phải hiện.
  const catalog = [...rafts, ...plan.lines.filter((l) => !rafts.some((r) => r.raftId === l.raftId)).map((l): EligibleRaft => ({
    raftId: l.raftId, raftCode: l.raftCode, zone: l.zone, product: l.expectedProduct, lanes: [], expectedHarvestDate: l.expectedHarvestDate,
  }))];
  const raftOf = (raftId: string) => catalog.find((r) => r.raftId === raftId);
  const total = mergeNeeds(drafts);
  const productIds = kept.length ? [] : total.map((n) => n.productId);
  const optionsOf = (line: HarvestPlanLineDraft) => catalog.filter((r) => r.raftId === line.raftId || raftFitsOrder(r, productIds));
  const plannedOf = (productId: string) => lines.reduce((sum, l) => sum + (raftOf(l.raftId)?.product?.id !== productId ? 0 : lockedLine(plan, l)?.lot?.cageCount ?? parseNumber(l.cages) ?? 0), 0);

  const change = (key: string, patch: Partial<HarvestPlanLineDraft>) => {
    setLines((current) => current.map((l) => (l.key === key ? { ...l, ...patch } : l)));
    setError("");
  };
  // Đổi bè sang vùng khác thì người phụ trách về mặc định.
  const pickRaft = (line: HarvestPlanLineDraft, raftId: string) =>
    change(line.key, { raftId, responsible: raftOf(raftId)?.zone.id === raftOf(line.raftId)?.zone.id ? line.responsible : "" });

  const save = async () => {
    const problem = orderIds.length === 0 ? "Kế hoạch phải có ít nhất một đơn."
      : orderIds.length > MAX_PLAN_ORDERS ? `Một kế hoạch tối đa ${MAX_PLAN_ORDERS} đơn.`
        : harvestPlanFormError(day, time, lines);
    setError(problem);
    if (problem) return;
    const saved = await run(() => updateHarvestPlan(plan.id, editPlanBody(plan, `${day}T${time}:00+07:00`, note, orderIds, lines)), `Đã lưu kế hoạch ${plan.code}.`);
    if (saved) navigate(-1);
  };

  return (
    <>
      <Section title="Đơn cần thu">
        {kept.length > 0 && <p className="form__hint">Đơn {kept.map((o) => o.code).join(", ")} đã xong nên vẫn giữ trong kế hoạch.</p>}
        <HarvestOrderList drafts={drafts} exceptIds={kept.map((o) => o.id)} busy={busy}
          onAdd={(draft) => { setDrafts((current) => [...current, draft]); setError(""); }}
          onRemove={(orderId) => { setDrafts((current) => current.filter((d) => d.salesOrder.id !== orderId)); setError(""); }} />
      </Section>

      <Section step={1} title="Thời gian thu">
        <div className="card form">
          <DateField label="Ngày thu (bắt buộc)" value={day} disabled={busy} onChange={(v) => { setDay(v); setError(""); }} />
          <NativePicker label="Giờ dự kiến (bắt buộc)" type="time" value={time} disabled={busy} onChange={(v) => { setTime(v); setError(""); }} />
        </div>
      </Section>

      <Section step={2} title="Bè và người thu">
        <div className="form">
          {lines.map((line, i) => {
            const locked = lockedLine(plan, line);
            if (locked) return (
              <div key={line.key} className="card form">
                <p className="block__title">Bè {locked.raftCode} · vùng {locked.zone.code}</p>
                <div><Badge {...lineLabel(locked)} /></div>
                <p className="form__hint">{locked.lot ? `Đã ghi lô ${locked.lot.lotCode}, ${num(locked.lot.cageCount, "lồng")}.` : "Đã bỏ luống ở bè này."} Không sửa được nữa.</p>
              </div>
            );
            const options = optionsOf(line);
            return <HarvestLineEditor key={line.key} title={`Bè ${i + 1}`} line={line} raft={raftOf(line.raftId)} day={day} busy={busy} options={options}
              taken={lines.filter((l) => l.key !== line.key).map((l) => l.raftId)}
              onPick={(raftId) => pickRaft(line, raftId)} onChange={(patch) => change(line.key, patch)}
              onRemove={lines.length > 1 ? () => { setLines((current) => current.filter((l) => l.key !== line.key)); setError(""); } : undefined} />;
          })}
          <Button fullWidth size="large" variant="secondary" disabled={busy || catalog.length <= lines.length} onClick={() => setLines((current) => [...current, { ...newHarvestLineDraft(), note: "" }])}>
            Thêm bè
          </Button>
          {total.length > 0 && kept.length === 0 && (
            <div className="card form" role="status">
              <p className="block__title">Đáp ứng các đơn</p>
              {total.map((n) => <p key={n.productId}>{needText(n)} · kế hoạch {num(plannedOf(n.productId), "lồng")}{n.cages !== null ? ` · ${gapText(n.cages - plannedOf(n.productId))}` : ""}</p>)}
            </div>
          )}
        </div>
      </Section>

      <Section step={3} title="Ghi chú (không bắt buộc)">
        <div className="card form">
          <Input.TextArea label="Ghi chú" value={note} maxLength={PLAN_NOTE_LIMIT.plan} showCount disabled={busy} onChange={(e) => setNote(e.target.value)} />
        </div>
      </Section>

      <div className="form block">
        <FormError text={error} />
        <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save()}>Lưu kế hoạch</Button>
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => navigate(-1)}>Không, quay lại</Button>
      </div>
    </>
  );
}
