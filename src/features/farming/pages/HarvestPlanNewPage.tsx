import type { BusyLeads, EligibleRaft, HarvestPlanLineDraft, HarvestPlanOrderDraft, OrderForPlan } from "@/features/farming/models/HarvestPlan";
import { useAtomValue } from "jotai";
import { useRef, useState } from "react";
import { Button, Input, useLocation, useNavigate, useSnackbar } from "zmp-ui";

import DateField from "@/components/DateField/DateField";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Section } from "@/components/Section/Section";
import { PermissionsPending } from "@/features/auth/components/PermissionsPending/PermissionsPending";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { HarvestLineEditor } from "@/features/farming/components/HarvestLineEditor/HarvestLineEditor";
import { HarvestOrderList } from "@/features/farming/components/HarvestOrderList/HarvestOrderList";
import { HarvestTripPicker } from "@/features/farming/components/HarvestTripPicker/HarvestTripPicker";
import {
  createHarvestPlan, eligibleRafts, getHarvestPlan, harvestPlanBody, harvestPlanFormError, openHarvestPlans, orderForPlan, raftFitsOrder, vnDayTime,
} from "@/features/farming/services/harvestPlanService";
import { gapText, mergeNeeds, needText, suggestedCages } from "@/features/farming/utils/harvestNeeds";
import { copiedLineDraft } from "@/features/farming/utils/harvestPlanEdit";
import { newHarvestLineDraft } from "@/features/farming/utils/harvestPlanText";
import { MAX_PLAN_ORDERS } from "@/features/farming/utils/harvestTrip";
import NativePicker from "@/features/workforce/components/NativePicker/NativePicker";
import { useLoad } from "@/hooks/useLoad";
import { errorText } from "@/utils/errorText";
import { dateTime, num, parseNumber, todayIso } from "@/utils/format";

const TITLE = "Lập kế hoạch thu hoạch";

/**
 * Lập kế hoạch thu hoạch (KHT) cho một hay nhiều đơn, như bản web (`?order=<id>[,<id>]`, mở từ yêu cầu mua): giờ dự kiến lấy giờ nhận hàng sớm nhất của các đơn, mỗi dòng là một bè
 * nuôi sản phẩm các đơn cần với số lồng dự kiến (gợi ý phần còn thiếu so với tổng các đơn), số người cần và người phụ trách (để trống thì Quản lý vùng của vùng). Không chọn
 * luống: luống chọn lúc ghi nhận thu. Lưu là Phiếu tạm; backend tạo kế hoạch ngày làm cho từng bè, mời đủ người rồi chốt ở màn kế hoạch. Chỉ Chủ HTX.
 * Đang có chuyến thu hoạch còn mở thì gắn được đơn vào chuyến đó thay vì lập kế hoạch mới (chốt 03/12/2026). Không gắn được (`&from=<kế hoạch>`) thì lập kế hoạch mới và phải chọn
 * người phụ trách, người đang phụ trách chuyến kia được ghi rõ.
 */
export default function HarvestPlanNewPage() {
  const query = new URLSearchParams(useLocation().search);
  const permissions = useAtomValue(permissionsAtom);
  if (!permissions) return <ManagePage title={TITLE}><PermissionsPending /></ManagePage>;
  if (!permissions.isCooperativeOwner) return <ManagePage title={TITLE}><Empty icon="zi-lock" title="Chỉ Chủ HTX lập kế hoạch thu hoạch" /></ManagePage>;
  return <PlanLoader asked={query.get("order") ?? ""} from={query.get("from") ?? ""} copy={query.get("copy") ?? ""} />;
}

/** Người đang phụ trách các bè chưa thu của chuyến không gắn được đơn. */
async function leadsOf(planId: string): Promise<BusyLeads | undefined> {
  if (!planId) return undefined;
  const plan = await getHarvestPlan(planId);
  return { planCode: plan.code, people: plan.lines.flatMap((l) => (l.state === "Open" && l.workPlan?.responsible ? [l.workPlan.responsible] : [])) };
}

/** Các bè của kế hoạch đem chép. */
const copiedLines = async (planId: string) => (planId ? (await getHarvestPlan(planId)).lines.map(copiedLineDraft) : undefined);

function PlanLoader({ asked, from, copy }: { asked: string; from: string; copy: string }) {
  const start = useLoad(
    () => Promise.all([Promise.all(asked.split(",").filter(Boolean).map(orderForPlan)), eligibleRafts(), leadsOf(from), copiedLines(copy)]),
    [asked, from, copy],
  );
  return (
    <ManagePage title={TITLE}>
      <Loadable data={start.data} error={start.error} reload={() => void start.reload()}>
        {([orders, { rafts }, busyLeads, copied]) => {
          const planned = orders.filter((o) => o.planId !== null);
          return (
            <>
              {planned.map((o) => <PlannedOrder key={o.draft.salesOrder.id} order={o} />)}
              {(planned.length === 0 || planned.length < orders.length) && (
                <PlanForm initial={orders.filter((o) => o.planId === null).map((o) => o.draft)} rafts={rafts} busyLeads={busyLeads} copied={copied} />
              )}
            </>
          );
        }}
      </Loadable>
    </ManagePage>
  );
}

/** Đơn vừa được lập kế hoạch ở nơi khác (hoặc lùi lại sau khi lưu): mở kế hoạch đó, không lập lần nữa. */
function PlannedOrder({ order }: { order: OrderForPlan }) {
  const navigate = useNavigate();
  return (
    <div className="card form">
      <p>Đơn {order.draft.salesOrder.code} đã có kế hoạch {order.planCode}.</p>
      <Button fullWidth size="large" onClick={() => navigate(`/manage/harvest-plans/${order.planId}`, { replace: true })}>
        Mở kế hoạch {order.planCode}
      </Button>
    </div>
  );
}

function PlanForm({ initial, rafts, busyLeads, copied }: { initial: HarvestPlanOrderDraft[]; rafts: EligibleRaft[]; busyLeads?: BusyLeads; copied?: HarvestPlanLineDraft[] }) {
  const navigate = useNavigate();
  const { openSnackbar } = useSnackbar();
  const trips = useLoad(openHarvestPlans, []);
  const [drafts, setDrafts] = useState(initial);
  const pickups = drafts.flatMap((d) => (d.plannedAt ? [d.plannedAt] : [])).sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
  // Giờ thu gợi ý là giờ nhận hàng sớm nhất lúc mở form; thêm đơn sau đó không đổi giờ người dùng đã thấy.
  const [pickup] = useState(() => (pickups[0] ? vnDayTime(pickups[0]) : null));
  const [day, setDay] = useState(pickup && pickup.day >= todayIso() ? pickup.day : todayIso());
  const [time, setTime] = useState(pickup?.time ?? "07:00");
  const [note, setNote] = useState("");
  const [rows, setRows] = useState<HarvestPlanLineDraft[]>(copied?.length ? copied : [newHarvestLineDraft()]);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const orderIds = drafts.map((d) => d.salesOrder.id);
  const needs = mergeNeeds(drafts);
  const productIds = needs.map((n) => n.productId);
  const options = rafts.filter((r) => raftFitsOrder(r, productIds));
  const raftOf = (id: string) => rafts.find((r) => r.raftId === id);
  // Ô chưa gõ lấy số gợi ý: phần tổng các đơn còn thiếu, tính lại mỗi khi thêm bớt đơn hay bè.
  const cages = suggestedCages(
    rows.map((l) => ({ key: l.key, productId: raftOf(l.raftId)?.product?.id ?? null, typed: l.typed ? l.cages : null, suggest: true })),
    new Map(needs.flatMap((n): [string, number][] => (n.cages !== null ? [[n.productId, n.cages]] : []))),
  );
  const lines = rows.map((l) => ({ ...l, cages: cages[l.key] }));
  const plannedOf = (productId: string) => lines.filter((l) => raftOf(l.raftId)?.product?.id === productId).reduce((sum, l) => sum + (parseNumber(l.cages) ?? 0), 0);

  const change = (key: string, patch: Partial<HarvestPlanLineDraft>) => {
    setRows((current) => current.map((l) => (l.key === key ? { ...l, ...patch, typed: l.typed || patch.cages !== undefined } : l)));
    setError("");
  };
  // Đổi bè sang vùng khác thì người phụ trách về mặc định.
  const pickRaft = (line: HarvestPlanLineDraft, raftId: string) =>
    change(line.key, { raftId, responsible: raftOf(raftId)?.zone.id === raftOf(line.raftId)?.zone.id ? line.responsible : "" });

  const formError = () => {
    if (orderIds.length === 0) return "Chọn ít nhất một đơn.";
    if (orderIds.length > MAX_PLAN_ORDERS) return `Một kế hoạch tối đa ${MAX_PLAN_ORDERS} đơn.`;
    // Bỏ đơn sau khi chọn bè: bè không còn nuôi sản phẩm nào các đơn cần.
    const stray = lines.findIndex((l) => l.raftId && !options.some((r) => r.raftId === l.raftId));
    if (stray >= 0) return `Bè ${stray + 1}: bè không nuôi sản phẩm các đơn cần.`;
    const problem = harvestPlanFormError(day, time, lines);
    if (problem) return problem;
    const noLead = busyLeads ? lines.findIndex((l) => !l.responsible) : -1;
    return noLead >= 0 ? `Bè ${noLead + 1}: chọn người phụ trách.` : "";
  };

  const save = async () => {
    if (lock.current) return;
    const problem = formError();
    if (problem) return setError(problem);
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const saved = await createHarvestPlan(harvestPlanBody(orderIds, day, time, note, lines));
      openSnackbar({ text: `Đã lưu kế hoạch ${saved.plan.code} (phiếu tạm). Mời đủ người cho từng bè rồi chốt kế hoạch.`, type: "success", duration: 4000 });
      navigate(`/manage/harvest-plans/${saved.plan.id}`, { replace: true });
    } catch (e) {
      setError(errorText(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <>
      {busyLeads && (
        <p className="form__intro">
          Kế hoạch mới, không gắn vào chuyến {busyLeads.planCode}{busyLeads.people.length > 0 ? ` (${[...new Set(busyLeads.people.map((p) => p.name))].join(", ")} đang phụ trách)` : ""}. Chọn người phụ trách khác cho từng bè.
        </p>
      )}

      <Section title="Đơn cần thu">
        <HarvestOrderList
          drafts={drafts}
          exceptIds={[]}
          busy={busy}
          onAdd={(draft) => {
            setDrafts((current) => [...current, draft]);
            setError("");
          }}
          onRemove={(orderId) => {
            setDrafts((current) => current.filter((d) => d.salesOrder.id !== orderId));
            setError("");
          }}
        />
      </Section>
      {needs.length > 0 && <Facts items={[["Tổng cần thu", needs.map(needText).join(", ")], ["Nhận hàng sớm nhất", pickups[0] ? dateTime(pickups[0]) : null]]} />}

      {!busyLeads && orderIds.length > 0 && (
        <HarvestTripPicker orderIds={orderIds} pickupAt={pickups[0] ?? null} trips={trips}
          onPick={(trip) => navigate(`/manage/harvest-plans/${trip.id}/orders?order=${orderIds.join(",")}`, { replace: true })} />
      )}

      <Section step={1} title="Thời gian thu">
        <div className="card form">
          <DateField label="Ngày thu (bắt buộc)" value={day} disabled={busy} onChange={(v) => { setDay(v); setError(""); }} />
          <NativePicker label="Giờ dự kiến (bắt buộc)" type="time" value={time} disabled={busy} onChange={(v) => { setTime(v); setError(""); }} />
        </div>
      </Section>

      <Section step={2} title="Bè và người thu">
        <div className="form">
          <p className="form__hint">
            Mỗi bè một dòng. Luống không chọn ở đây: người thu chọn luống lúc ghi nhận thu.
            {options.length < rafts.length ? " Chỉ hiện bè nuôi sản phẩm các đơn cần." : ""}
          </p>
          {options.length === 0 && <p className="form__hint">Chưa có bè nào nuôi sản phẩm các đơn cần mà còn luống thu được. Hãy kiểm tra chu kỳ nuôi của các bè.</p>}
          {lines.map((line, i) => (
            <HarvestLineEditor key={line.key} title={`Bè ${i + 1}`} line={line} raft={raftOf(line.raftId)} day={day} busy={busy} options={options} busyLeads={busyLeads}
              taken={lines.filter((l) => l.key !== line.key).map((l) => l.raftId)}
              onPick={(raftId) => pickRaft(line, raftId)} onChange={(patch) => change(line.key, patch)}
              onRemove={lines.length > 1 ? () => setRows((current) => current.filter((l) => l.key !== line.key)) : undefined} />
          ))}
          <Button fullWidth size="large" variant="secondary" disabled={busy || options.length <= lines.length} onClick={() => setRows((current) => [...current, newHarvestLineDraft()])}>
            Thêm bè
          </Button>
          {needs.length > 0 && (
            <div className="card form" role="status">
              <p className="block__title">Đáp ứng các đơn</p>
              {needs.map((n) => (
                <p key={n.productId}>
                  {needText(n)} · kế hoạch {num(plannedOf(n.productId), "lồng")}{n.cages !== null ? ` · ${gapText(n.cages - plannedOf(n.productId))}` : ""}
                </p>
              ))}
              <p className="form__hint">Thiếu vẫn lưu được; đủ người ở mọi bè thì mới nhận đơn và chốt kế hoạch được.</p>
            </div>
          )}
        </div>
      </Section>

      <Section step={3} title="Ghi chú (không bắt buộc)">
        <div className="card form">
          <Input.TextArea label="Ghi chú" value={note} maxLength={500} showCount disabled={busy} onChange={(e) => setNote(e.target.value)} />
        </div>
      </Section>

      <div className="form block">
        <FormError text={error} />
        <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save()}>
          Lưu kế hoạch
        </Button>
      </div>
    </>
  );
}
