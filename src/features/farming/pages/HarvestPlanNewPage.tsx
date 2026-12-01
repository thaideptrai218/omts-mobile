import type { EligibleRaft, HarvestPlanLineDraft, HarvestPlanOrderDraft } from "@/features/farming/models/HarvestPlan";
import { useAtomValue } from "jotai";
import { useRef, useState } from "react";
import { Button, Input, Select, useLocation, useNavigate, useSnackbar } from "zmp-ui";

import DateField from "@/components/DateField/DateField";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { Section } from "@/components/Section/Section";
import { PermissionsPending } from "@/features/auth/components/PermissionsPending/PermissionsPending";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import {
  createHarvestPlan, eligibleRafts, harvestPlanBody, harvestPlanFormError, harvestPlanOrderDraft, numberInput, raftFitsOrder, vnDayTime,
} from "@/features/farming/services/harvestPlanService";
import NativePicker from "@/features/workforce/components/NativePicker/NativePicker";
import { planResponsibles } from "@/features/workforce/services/workDayPlanService";
import { useLoad } from "@/hooks/useLoad";
import { errorText } from "@/utils/errorText";
import { date, num, parseNumber, todayIso } from "@/utils/format";
import { newOperationId } from "@/utils/operationId";

const TITLE = "Lập kế hoạch thu hoạch";
const newLine = (): HarvestPlanLineDraft => ({ key: newOperationId(), raftId: "", cages: "", people: "1", responsible: "" });

/**
 * Lập kế hoạch thu hoạch (KHT) cho đơn của một yêu cầu mua, như bản web (`?order=<mã đơn>`): giờ dự kiến lấy giờ nhận hàng của đơn, mỗi dòng là một bè
 * nuôi sản phẩm của đơn với số lồng dự kiến (gợi ý phần đơn còn thiếu), số người cần và người phụ trách (để trống thì Quản lý vùng của vùng). Không chọn
 * luống: luống chọn lúc ghi nhận thu. Lưu là Phiếu tạm; backend tạo kế hoạch ngày làm cho từng bè, mời đủ người rồi chốt ở màn kế hoạch. Chỉ Chủ HTX.
 */
export default function HarvestPlanNewPage() {
  const orderId = new URLSearchParams(useLocation().search).get("order") ?? "";
  const permissions = useAtomValue(permissionsAtom);
  if (!permissions) return <ManagePage title={TITLE}><PermissionsPending /></ManagePage>;
  if (!permissions.isCooperativeOwner) return <ManagePage title={TITLE}><Empty icon="zi-lock" title="Chỉ Chủ HTX lập kế hoạch thu hoạch" /></ManagePage>;
  if (!orderId) return <ManagePage title={TITLE}><Empty icon="zi-info-circle" title="Chưa chọn đơn" text="Mở yêu cầu mua rồi bấm Lập kế hoạch thu hoạch." /></ManagePage>;
  return <PlanLoader orderId={orderId} />;
}

function PlanLoader({ orderId }: { orderId: string }) {
  const draft = useLoad(() => harvestPlanOrderDraft(orderId), [orderId]);
  const rafts = useLoad(() => eligibleRafts(), []);
  return (
    <ManagePage title={TITLE}>
      <Loadable data={draft.data} error={draft.error} reload={() => void draft.reload()}>
        {(d) => (
          <Loadable data={rafts.data} error={rafts.error} reload={() => void rafts.reload()}>
            {(r) => <PlanForm orderId={orderId} draft={d} rafts={r.rafts} />}
          </Loadable>
        )}
      </Loadable>
    </ManagePage>
  );
}

/** Cần, dự kiến và còn thiếu của một sản phẩm của đơn, theo số lồng các bè nuôi sản phẩm đó. */
function coverageText(need: number | null, planned: number): string {
  if (need === null) return `kế hoạch ${num(planned, "lồng")}`;
  const gap = Math.round((need - planned) * 100) / 100;
  return `cần ${num(need, "lồng")}, kế hoạch ${num(planned, "lồng")} · ${gap > 0 ? `thiếu ${num(gap, "lồng")}` : gap < 0 ? `dư ${num(-gap, "lồng")}` : "đủ"}`;
}

function PlanForm({ orderId, draft, rafts }: { orderId: string; draft: HarvestPlanOrderDraft; rafts: EligibleRaft[] }) {
  const navigate = useNavigate();
  const { openSnackbar } = useSnackbar();
  const pickupAt = draft.plannedAt ? vnDayTime(draft.plannedAt) : null;
  const [day, setDay] = useState(pickupAt && pickupAt.day >= todayIso() ? pickupAt.day : todayIso());
  const [time, setTime] = useState(pickupAt?.time ?? "07:00");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<HarvestPlanLineDraft[]>([newLine()]);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const productIds = draft.products.map((p) => p.productId);
  const options = rafts.filter((r) => raftFitsOrder(r, productIds));
  const raftOf = (id: string) => rafts.find((r) => r.raftId === id);
  // Số lồng kế hoạch đã có của một sản phẩm, trừ dòng đang sửa.
  const plannedOf = (productId: string, except?: string) =>
    lines.filter((l) => l.key !== except && raftOf(l.raftId)?.product?.id === productId).reduce((sum, l) => sum + (parseNumber(l.cages) ?? 0), 0);

  const change = (key: string, patch: Partial<HarvestPlanLineDraft>) => {
    setLines((current) => current.map((l) => (l.key === key ? { ...l, ...patch } : l)));
    setError("");
  };
  // Chọn bè thì gợi ý số lồng đơn còn thiếu của sản phẩm bè đó; đổi bè sang vùng khác thì người phụ trách về mặc định.
  const pickRaft = (line: HarvestPlanLineDraft, raftId: string) => {
    const product = raftOf(raftId)?.product;
    const need = product ? draft.products.find((p) => p.productId === product.id)?.expectedCageCount ?? null : null;
    const short = need === null || !product ? null : Math.ceil(need - plannedOf(product.id, line.key));
    change(line.key, { raftId, responsible: raftOf(raftId)?.zone.id === raftOf(line.raftId)?.zone.id ? line.responsible : "", cages: short && short > 0 ? numberInput(short) : line.cages });
  };

  const save = async () => {
    if (lock.current) return;
    const problem = harvestPlanFormError(day, time, lines);
    if (problem) return setError(problem);
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const saved = await createHarvestPlan(harvestPlanBody(orderId, day, time, note, lines));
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
      <Facts
        items={[
          ["Đơn hàng", draft.salesOrder.customer ? `${draft.salesOrder.code} · ${draft.salesOrder.customer.name}` : draft.salesOrder.code],
          ["Sản phẩm cần", draft.products.map((p) => `${p.productName} ${p.expectedCageCount !== null ? num(p.expectedCageCount, "lồng") : num(p.quantity, p.unitName)}`).join(", ") || null],
          ["Giờ nhận hàng", pickupAt ? `${date(pickupAt.day)} ${pickupAt.time}` : null],
        ]}
      />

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
            {options.length < rafts.length ? " Chỉ hiện bè nuôi sản phẩm của đơn." : ""}
          </p>
          {options.length === 0 && <p className="form__hint">Chưa có bè nào nuôi sản phẩm của đơn mà còn luống thu được. Hãy kiểm tra chu kỳ nuôi của các bè.</p>}
          {lines.map((line, i) => (
            <LineEditor key={line.key} index={i} line={line} raft={raftOf(line.raftId)} day={day} busy={busy} options={options}
              taken={lines.filter((l) => l.key !== line.key).map((l) => l.raftId)}
              onPick={(raftId) => pickRaft(line, raftId)} onChange={(patch) => change(line.key, patch)}
              onRemove={lines.length > 1 ? () => setLines((current) => current.filter((l) => l.key !== line.key)) : undefined} />
          ))}
          <Button fullWidth size="large" variant="secondary" disabled={busy || options.length <= lines.length} onClick={() => setLines((current) => [...current, newLine()])}>
            Thêm bè
          </Button>
          {draft.products.length > 0 && (
            <div className="card form" role="status">
              <p className="block__title">Đáp ứng đơn hàng</p>
              {draft.products.map((p) => (
                <p key={p.productId}>{p.productName}: {coverageText(p.expectedCageCount, plannedOf(p.productId))}</p>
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

/** Một dòng của kế hoạch: bè, số lồng dự kiến, số người cần, người phụ trách (danh sách theo vùng của bè). */
function LineEditor({ index, line, raft, day, busy, options, taken, onPick, onChange, onRemove }: {
  index: number; line: HarvestPlanLineDraft; raft: EligibleRaft | undefined; day: string; busy: boolean; options: EligibleRaft[]; taken: string[];
  onPick: (raftId: string) => void; onChange: (patch: Partial<HarvestPlanLineDraft>) => void; onRemove?: () => void;
}) {
  const zoneId = raft?.zone.id ?? "";
  const leads = useLoad(() => (zoneId ? planResponsibles(zoneId) : Promise.resolve([])), [zoneId]);
  // Chỉ nhắc, không chặn: hàu của bè chưa đủ ngày thu vào ngày đã chọn.
  const early = raft?.expectedHarvestDate && raft.expectedHarvestDate > day ? raft.expectedHarvestDate : null;
  return (
    <div className="card form">
      <p className="block__title">Bè {index + 1}</p>
      <Select label="Bè (bắt buộc)" placeholder="Chọn bè" value={line.raftId} disabled={busy} closeOnSelect onChange={(v) => onPick(String(v))}>
        {options.map((r) => (
          <Select.Option key={r.raftId} value={r.raftId} disabled={taken.includes(r.raftId)}
            title={`${r.raftCode} · vùng ${r.zone.code}${r.product ? ` · ${r.product.name}` : ""}`} />
        ))}
      </Select>
      {raft && <p className="form__hint">{raft.lanes.filter((l) => l.state === "Free").length}/{raft.lanes.length} luống còn thu được.</p>}
      {early && <p className="form__hint">Hàu của bè dự kiến đủ ngày thu từ {date(early)}. Thu sớm hơn vẫn lưu được.</p>}
      <NumberInput label="Số lồng dự kiến (không bắt buộc)" decimal value={line.cages} disabled={busy} onChange={(cages) => onChange({ cages })}
        helperText="Gợi ý theo phần đơn còn thiếu. 0,5 là nửa lồng." />
      <NumberInput label="Số người cần (bắt buộc)" value={line.people} disabled={busy} onChange={(people) => onChange({ people })}
        helperText="Không tính người phụ trách. Mời người ở kế hoạch ngày làm của bè sau khi lưu." />
      {zoneId && (
        <Loadable data={leads.data} error={leads.error} reload={() => void leads.reload()}>
          {(items) => (
            <Select label="Người phụ trách" value={line.responsible} disabled={busy} closeOnSelect onChange={(v) => onChange({ responsible: String(v) })}>
              <Select.Option value="" title="Mặc định: Quản lý vùng của vùng" />
              {items.map((l) => <Select.Option key={l.accountId} value={l.accountId} title={l.isCaller ? `${l.name} (tôi)` : l.name} />)}
            </Select>
          )}
        </Loadable>
      )}
      {onRemove && (
        <Button fullWidth size="large" variant="secondary" type="danger" disabled={busy} onClick={onRemove}>
          Bỏ bè này
        </Button>
      )}
    </div>
  );
}
