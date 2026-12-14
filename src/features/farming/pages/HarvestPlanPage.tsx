import type { HarvestPlan, HarvestPlanLine, ShortWorkDayPlan } from "@/features/farming/models/HarvestPlan";
import { useAtomValue } from "jotai";
import { useState } from "react";
import { Button, Input, Sheet, useNavigate, useParams, useSnackbar } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { HarvestPlanTotals } from "@/features/farming/components/HarvestPlanTotals/HarvestPlanTotals";
import { PLAN_STATUS, cancelHarvestPlan, confirmHarvestPlan, getHarvestPlan, shortPlansOf, skipPlanLanes, unskipPlanLanes, vnDayTime } from "@/features/farming/services/harvestPlanService";
import { PLAN_NOTE_LIMIT } from "@/features/farming/utils/harvestPlanEdit";
import { plannedCagesHint } from "@/features/farming/utils/plannedCages";
import { lineNeedsLock } from "@/features/farming/utils/harvestTrip";
import { executorText, laneSummary, lineLabel, planStatusLabel, progressText } from "@/features/farming/utils/harvestPlanText";
import { workPlansPath } from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { date, dateTime, num, todayIso } from "@/utils/format";

/**
 * Câu hỏi lại và chữ báo thành công của "Chốt kế hoạch", bước duy nhất còn bấm tay: kế hoạch đã chốt ghi nhận thu ngay, và tự hoàn thành khi mọi bè
 * xong (máy chủ không còn bước nhận, bàn giao, hoàn thành).
 */
const CONFIRM = {
  button: "Chốt kế hoạch",
  title: "Chốt kế hoạch thu hoạch?",
  message: "Chốt xong, đội của từng bè được chốt theo kế hoạch ngày làm và Quản lý vùng của các vùng trong kế hoạch được báo để đi thu theo kế hoạch. Bè còn thiếu người sẽ được hỏi lại trước khi chốt.",
  done: "Đã chốt kế hoạch. Quản lý vùng đã được báo để đi thu.",
};

/** Nút "Cân ngay" của kế hoạch đã hoàn thành: một lô thì mở phiếu cân của lô đó, nhiều lô thì mở danh sách lô chờ cân. Null khi chưa hoàn thành hoặc không có lô. */
function weighPath(p: HarvestPlan): string | null {
  const lots = p.lines.flatMap((line) => (line.lot ? [line.lot] : []));
  if (p.statusId !== PLAN_STATUS.completed || lots.length === 0) return null;
  return lots.length === 1 ? `/manage/weighings/${lots[0].id}` : "/manage/weighings";
}

/**
 * Một kế hoạch thu hoạch: tiến độ, các đơn được phục vụ và từng bè. Bè chờ thu có nút "Ghi nhận thu hoạch"; bè đã thu hiện lô; Chủ HTX có nút
 * "Cân lô này" sang phiếu cân của lô (phiếu cân chỉ Chủ HTX xem). Mỗi bè có kế hoạch ngày làm riêng để mời người; Chủ HTX bấm "Chốt kế hoạch" (chỉ hiện khi
 * backend cho phép), bè còn thiếu người thì máy chủ hỏi lại (CONFIRM_SHORT) và Chủ HTX chọn vẫn chốt hay quay lại mời thêm người. Chủ HTX thấy cần thu theo tổng các đơn và gắn thêm đơn được khi kế hoạch còn mở. Kế hoạch tự hoàn thành khi mọi bè xong, lúc đó Chủ HTX có nút "Cân ngay" ở cuối trang.
 */
export default function HarvestPlanPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const plan = useLoad(() => getHarvestPlan(id), [id]);
  const owner = !!useAtomValue(permissionsAtom)?.isCooperativeOwner;
  const { busy, run } = useAction();
  const [asking, setAsking] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [skipping, setSkipping] = useState<HarvestPlanLine | null>(null);
  // Bè còn thiếu người khi chốt kế hoạch (409 CONFIRM_SHORT): hỏi Chủ HTX có vẫn chốt không.
  const [short, setShort] = useState<ShortWorkDayPlan[] | null>(null);
  const { openSnackbar } = useSnackbar();

  /** Chốt kế hoạch; `confirmShort` là Chủ HTX đã đồng ý chốt dù còn bè thiếu người. */
  const confirm = async (p: HarvestPlan, confirmShort = false) => {
    // Không truyền chữ thành công cho `run`: câu hỏi bè thiếu người không phải là đã chốt.
    const result = await run(async () => {
      try {
        return await confirmHarvestPlan(p, confirmShort);
      } catch (e) {
        const plans = confirmShort ? null : shortPlansOf(e);
        if (plans) return plans;
        throw e;
      }
    });
    setAsking(false);
    if (Array.isArray(result)) { setShort(result); return; }
    setShort(null);
    if (result) {
      openSnackbar({ text: CONFIRM.done, type: "success", duration: 4000 });
      plan.setData(result.plan);
    } else void plan.reload();
  };

  const cancel = async (p: HarvestPlan, reason: string): Promise<boolean> => {
    const saved = await run(() => cancelHarvestPlan(p, reason), "Đã hủy kế hoạch thu hoạch.");
    if (saved) plan.setData(saved.plan);
    return !!saved;
  };

  const canConfirm = !!plan.data && plan.data.allowedActions.includes("Confirm");
  const weigh = plan.data && owner ? weighPath(plan.data) : null;

  return (
    <ManagePage
      title={plan.data ? `Kế hoạch ${plan.data.code}` : "Kế hoạch thu hoạch"}
      footer={
        canConfirm || weigh ? (
          <div className="sheet-actions">
            {canConfirm && (
              <Button fullWidth size="large" disabled={busy} onClick={() => setAsking(true)}>
                {CONFIRM.button}
              </Button>
            )}
            {weigh && (
              <Button fullWidth size="large" disabled={busy} onClick={() => navigate(weigh)}>
                Cân ngay
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      <Loadable data={plan.data} error={plan.error} reload={() => void plan.reload()}>
        {(p) => {
          const status = planStatusLabel(p.statusId);
          return (
            <>
              <Facts
                items={[
                  ["Trạng thái", <Badge key="status" text={status.text} tone={status.tone} />],
                  ["Thu lúc", dateTime(p.plannedAt)],
                  ["Người thu", executorText(p.executor)],
                  ["Vùng nuôi", p.zones.map((z) => `${z.code} · ${z.name}`).join(", ")],
                  ["Đơn hàng", p.orders.map((o) => (o.customer ? `${o.code} · ${o.customer.name}` : o.code)).join(", ") || null],
                  ["Tiến độ", progressText(p.progress)],
                  ["Nhân công", p.staffing ? staffingText(p.staffing.confirmed + p.staffing.external, p.staffing.requiredPeople, p.staffing.ready, p.staffing.missing) : null],
                  ["Ghi chú", p.note],
                  ["Hủy lúc", p.cancelledAt ? dateTime(p.cancelledAt) : null],
                  ["Lý do hủy", p.cancelReason],
                ]}
              />
              {p.statusId === PLAN_STATUS.draft && p.orders.some((o) => o.unacceptedRequestCode) && (
                <p className="form__hint">Nhận yêu cầu mua {p.orders.flatMap((o) => (o.unacceptedRequestCode ? [o.unacceptedRequestCode] : [])).join(", ")} trước khi chốt kế hoạch.</p>
              )}
              {p.statusId === PLAN_STATUS.draft && !p.allowedActions.includes("Confirm") && (
                <p className="form__hint">Phiếu tạm: mời người cho từng bè (nút ở mỗi bè bên dưới). Chủ HTX bấm "Chốt kế hoạch" rồi mới đi thu được.</p>
              )}
              {owner && p.allowedActions.includes("Edit") && (
                <>
                  <HarvestPlanTotals plan={p} />
                  <div className="form block">
                    <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => navigate(`/manage/harvest-plans/${p.id}/orders`)}>
                      Gắn thêm đơn
                    </Button>
                  </div>
                </>
              )}
              <Section title="Các bè cần thu">
                <div className="form">
                  {p.lines.map((line) => (
                    <LineCard key={line.id} plan={p} line={line} owner={owner} busy={busy} onSkip={() => setSkipping(line)}
                      onUnskip={async () => {
                        const lanes = line.lanes.filter((l) => l.state === "Skipped").map((l) => l.laneNumber);
                        const next = await run(() => unskipPlanLanes(p.id, line.id, lanes), "Đã đưa các luống trở lại kế hoạch.");
                        if (next) plan.setData(next);
                      }} />
                  ))}
                </div>
              </Section>
              {!!p.orderOverview?.length && (
                <Section title="Cân và giao hàng">
                  <Rows>
                    {p.orderOverview.map((o) => (
                      <Row key={o.orderId} title={o.customer ? `${o.orderCode} · ${o.customer.name}` : o.orderCode}
                        meta={[`đặt ${num(o.orderedKg, "kg")}`, `đã cân ${num(o.weighedKg, "kg")}`, o.invoiceCodes.length ? `hóa đơn ${o.invoiceCodes.join(", ")}` : null, o.inPlan ? null : "ngoài kế hoạch"].filter(Boolean).join(" · ")}
                        badge={o.canInvoice ? <Badge text="Lập hóa đơn được" tone="success" /> : undefined}
                        onClick={owner ? () => navigate(`/manage/sales-orders/${o.orderId}`) : undefined} />
                    ))}
                  </Rows>
                </Section>
              )}
              {(owner || p.allowedActions.includes("Cancel")) && (
                <div className="button-stack">
                  {owner && p.allowedActions.includes("Edit") && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => navigate(`/manage/harvest-plans/${p.id}/edit`)}>Sửa kế hoạch</Button>}
                  {owner && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => navigate(`/manage/harvest-plans/new?copy=${p.id}`)}>Chép thành kế hoạch mới</Button>}
                  {p.allowedActions.includes("Cancel") && <Button fullWidth size="large" variant="secondary" type="danger" disabled={busy} onClick={() => setCancelling(true)}>Hủy kế hoạch</Button>}
                </div>
              )}
              <ReasonSheet visible={cancelling} busy={busy} danger required maxLength={PLAN_NOTE_LIMIT.plan} title={`Hủy kế hoạch ${p.code}?`} confirmText="Hủy kế hoạch"
                intro="Lịch ngày làm của các bè trong kế hoạch cũng bị hủy và người đã mời được báo." onClose={() => setCancelling(false)} onConfirm={(reason) => cancel(p, reason)} />
              <ConfirmSheet visible={asking} title={CONFIRM.title} message={CONFIRM.message} confirmText={CONFIRM.button}
                busy={busy} onClose={() => setAsking(false)} onConfirm={() => void confirm(p)} />
              <ConfirmSheet visible={short !== null} busy={busy} title="Vẫn chốt khi còn bè thiếu người?" confirmText="Vẫn chốt kế hoạch"
                message={short && <>
                  <p>{short.length ? "Các bè sau chưa đủ người:" : "Còn bè chưa đủ người."}</p>
                  {short.map((row) => (
                    <p key={row.planId}>
                      {row.raftCode ? `Bè ${row.raftCode}` : `Kế hoạch ${row.planCode}`} còn thiếu {num(row.missing, "người")} ({row.present}/{row.required} người, kế hoạch {row.planCode}).
                    </p>
                  ))}
                  <p>Chốt kế hoạch sẽ chốt luôn đội đang có của các bè này. Muốn mời thêm người thì bấm Không, quay lại.</p>
                </>}
                onClose={() => setShort(null)} onConfirm={() => void confirm(p, true)} />
              <SkipSheet plan={p} line={skipping} onClose={() => setSkipping(null)} onSaved={(next) => { setSkipping(null); plan.setData(next); }} />
            </>
          );
        }}
      </Loadable>
    </ManagePage>
  );
}

/** "3/5 người · thiếu 2" hoặc "5/5 người · đủ người". */
function staffingText(present: number, required: number | null, ready: boolean, missing: number): string {
  return `${present}/${required ?? "?"} người · ${ready ? "đủ người" : `thiếu ${missing}`}`;
}

/** Một bè của kế hoạch: luống, sản phẩm, số lồng dự kiến, người thu (kế hoạch ngày làm của bè), lô đã thu và các nút của bè. */
function LineCard({ plan, line, owner, busy, onSkip, onUnskip }: { plan: HarvestPlan; line: HarvestPlanLine; owner: boolean; busy: boolean; onSkip: () => void; onUnskip: () => void }) {
  const navigate = useNavigate();
  const label = lineLabel(line);
  const open = line.state === "Open";
  const canHarvest = open && line.canHarvest && plan.allowedActions.includes("Harvest");
  const canSkip = open && line.canHarvest && plan.allowedActions.includes("SkipLane");
  const hasPlanned = line.lanes.some((l) => l.state === "Planned");
  const skipped = line.lanes.filter((l) => l.state === "Skipped");
  // Chỉ nhắc, không chặn: hàu của chu kỳ chưa đủ ngày thu theo ngày trưởng thành của giống.
  const early = open && line.expectedHarvestDate && line.expectedHarvestDate > todayIso() ? line.expectedHarvestDate : null;
  return (
    <div className="card form">
      <div>
        <p className="request__name">Bè {line.raftCode} · vùng {line.zone.code}</p>
        <p className="row__badges"><Badge text={label.text} tone={label.tone} /></p>
      </div>
      <p className="form__hint">
        {[
          line.expectedProduct?.name,
          plannedCagesHint(line.expectedCageCount) !== null ? `dự kiến khoảng ${num(plannedCagesHint(line.expectedCageCount), "lồng")}` : null,
          ...laneSummary(line),
        ].filter(Boolean).join(" · ")}
      </p>
      {line.note && <p className="form__hint">Ghi chú: {line.note}</p>}
      {line.workPlan && (
        <>
          <p className="form__hint">
            Người thu: kế hoạch ngày làm {line.workPlan.code}, {staffingText(line.workPlan.present, line.workPlan.requiredPeople, line.workPlan.full, line.workPlan.missing)}
            {line.workPlan.responsible ? ` · phụ trách ${line.workPlan.responsible.name}` : ""}.
          </p>
          <Button fullWidth size="large" variant="secondary" onClick={() => navigate(workPlansPath(vnDayTime(plan.plannedAt).day, line.workPlan!.id))}>
            {line.workPlan.full ? "Xem người thu" : "Mời người thu bè này"}
          </Button>
        </>
      )}
      {plan.statusId !== PLAN_STATUS.draft && lineNeedsLock(line) && (
        <div>
          <Badge text="Chưa chốt người" tone="warning" />
          <p className="form__hint">Bè này chưa chốt người (bè thêm sau): mời đủ người rồi chốt người trước khi ghi nhận thu.</p>
        </div>
      )}
      {skipped.length > 0 && skipped[0].skipReason && <p className="form__hint">Lý do không thu: {skipped[0].skipReason}</p>}
      {early && <p className="form__hint">Hàu của bè dự kiến đủ ngày thu từ {date(early)}. Thu sớm hơn vẫn được, hãy kiểm tra hàu trước.</p>}
      {line.lot && (
        <>
          <p className="form__hint">
            Lô {line.lot.lotCode} · {num(line.lot.cageCount, "lồng")} · thu lúc {dateTime(line.lot.harvestedAt)}
          </p>
          {owner && (
            <Button fullWidth size="large" onClick={() => navigate(`/manage/weighings/${line.lot!.id}`)}>
              Cân lô này
            </Button>
          )}
        </>
      )}
      {canHarvest && (hasPlanned || line.lanes.length === 0) && (
        <Button fullWidth size="large" disabled={busy} onClick={() => navigate(`/manage/harvest-plans/${plan.id}/lines/${line.id}`)}>
          Ghi nhận thu hoạch
        </Button>
      )}
      {canSkip && hasPlanned && (
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onSkip}>
          Không thu một số luống
        </Button>
      )}
      {canSkip && skipped.length > 0 && (
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onUnskip}>
          Thu lại các luống đã bỏ
        </Button>
      )}
    </div>
  );
}

/** Chọn luống không thu và ghi lý do; Chủ HTX được báo. Bỏ hết luống thì bè coi như xong. */
function SkipSheet({ plan, line, onClose, onSaved }: { plan: HarvestPlan; line: HarvestPlanLine | null; onClose: () => void; onSaved: (plan: HarvestPlan) => void }) {
  const { busy, run } = useAction();
  const [lanes, setLanes] = useState<number[]>([]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const planned = line?.lanes.filter((l) => l.state === "Planned") ?? [];

  const close = () => {
    setLanes([]);
    setReason("");
    setError("");
    onClose();
  };

  const save = async () => {
    if (!line) return;
    if (lanes.length === 0) return setError("Chọn ít nhất một luống không thu.");
    if (!reason.trim()) return setError("Nhập lý do không thu.");
    if (reason.trim().length > 500) return setError("Lý do tối đa 500 ký tự.");
    setError("");
    const next = await run(() => skipPlanLanes(plan.id, line.id, lanes, reason), "Đã ghi các luống không thu. Chủ HTX đã được báo.");
    if (next) {
      setLanes([]);
      setReason("");
      onSaved(next);
    }
  };

  return (
    <Sheet visible={!!line} onClose={close} autoHeight mask handler swipeToClose={!busy} title={line ? `Không thu luống ở bè ${line.raftCode}` : ""}>
      <div className="sheet-form form">
        <p className="form__intro">Chọn các luống sẽ không thu lần này. Bỏ hết luống thì bè này coi như xong, không có lô.</p>
        <div className="crew-list">
          {planned.map((l) => (
            <label key={l.laneId} className="crew-choice">
              <input type="checkbox" checked={lanes.includes(l.laneNumber)} disabled={busy}
                onChange={(e) => setLanes((current) => (e.target.checked ? [...current, l.laneNumber] : current.filter((n) => n !== l.laneNumber)))} />
              <span>Luống {l.laneNumber}</span>
            </label>
          ))}
        </div>
        <Input.TextArea label="Lý do (bắt buộc)" value={reason} maxLength={500} showCount disabled={busy} onChange={(e) => setReason(e.target.value)} />
        <FormError text={error} />
        <div className="sheet-actions">
          <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save()}>
            Ghi luống không thu
          </Button>
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={close}>
            Quay lại
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
