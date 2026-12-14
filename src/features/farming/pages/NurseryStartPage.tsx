import type { NurseryDraft, NurserySeedLot } from "@/features/farming/models/Nursery";
import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import type { PlanLockRequest } from "@/features/workforce/utils/workPlanText";
import { useAtomValue } from "jotai";
import { useState } from "react";
import { Button, Input, Select, useLocation, useNavigate, useSnackbar } from "zmp-ui";

import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import DateField from "@/components/DateField/DateField";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { PhotoField } from "@/components/PhotoField/PhotoField";
import { PermissionsPending } from "@/features/auth/components/PermissionsPending/PermissionsPending";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { nurserySeedLots, startNursery } from "@/features/farming/services/nurseryService";
import { NURSERY_LIMITS, nurseryDraftError } from "@/features/farming/utils/nurseryText";
import { matchesNurseryStartPlan, nurseryStartSeedLot } from "@/features/farming/utils/nurseryStart";
import { LockPlanSheet } from "@/features/workforce/components/LockPlanSheet/LockPlanSheet";
import { PlanChooser } from "@/features/workforce/components/PlanChooser/PlanChooser";
import { getWorkDayPlan } from "@/features/workforce/services/workDayPlanService";
import { askResponsibleText, canLockPlan, crewText, isOpenPlan, planLockRequestOf, workPlansPath } from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { date, num, parseNumber, todayIso } from "@/utils/format";
import { hasPermissionAction } from "@/utils/permissionAction";

/**
 * Bắt đầu ươm (NURSERY-01): luôn ghi từ một kế hoạch ngày làm Ươm giống. Mở từ kế hoạch (`?plan=<id>`) thì vào thẳng phiếu; mở từ danh sách thì chọn
 * kế hoạch trước. Lô giống, ngày, người phụ trách và đội lấy theo kế hoạch; người ghi chỉ nhập số mảnh, ghi chú và chụp ảnh.
 */
export default function NurseryStartPage() {
  const navigate = useNavigate();
  const can = useBusinessPermission();
  const permissions = useAtomValue(permissionsAtom);
  const query = new URLSearchParams(useLocation().search);
  const planId = query.get("plan");
  const seedLotId = query.get("seedLot");
  const lotQuery = seedLotId ? `&seedLot=${encodeURIComponent(seedLotId)}` : "";

  if (planId) return <StartLoader key={`${planId}:${seedLotId ?? ""}`} planId={planId} seedLotId={seedLotId} />;
  return <ManagePage title="Bắt đầu ươm">
    <p className="form__intro">Chọn kế hoạch ngày làm Ươm giống để ghi đợt ươm.</p>
    <PlanChooser match={(p) => matchesNurseryStartPlan(p, seedLotId) && hasPermissionAction(permissions, "CULTIVATION_CYCLES", "Create", p.zone.id)}
      canCreate={can("WORK_ASSIGNMENTS", "Create")}
      emptyText={seedLotId ? "Chưa có kế hoạch bắt đầu ươm phù hợp với lô giống này. Hãy tạo kế hoạch rồi chốt người trước khi ươm."
        : "Đợt ươm chỉ ghi được từ kế hoạch Ươm giống. Tạo kế hoạch, chọn lô giống và chốt người trước."}
      onCreate={() => navigate(`/manage/work-plans?create=Nursery${lotQuery}`)}
      onPick={(p) => navigate(`/manage/nursery/new?plan=${p.id}${lotQuery}`, { replace: true })}
      onOpenPlan={(p) => navigate(`${workPlansPath(p.workDate, p.id)}${lotQuery}`)} />
  </ManagePage>;
}

function StartLoader({ planId, seedLotId }: { planId: string; seedLotId: string | null }) {
  const permissions = useAtomValue(permissionsAtom);
  const loaded = useLoad(async () => {
    if (!permissions) return null;
    const plan = await getWorkDayPlan(planId);
    const canStart = matchesNurseryStartPlan(plan, seedLotId) && isOpenPlan(plan);
    const canRecord = hasPermissionAction(permissions, "CULTIVATION_CYCLES", "Create", plan.zone.id);
    return { plan, canRecord, lots: canStart && canRecord ? await nurserySeedLots(plan.zone.id) : null };
  }, [planId, seedLotId, permissions]);
  if (loaded.data?.lots) return <StartForm plan={loaded.data.plan} lots={loaded.data.lots} seedLotId={seedLotId} onLocked={() => void loaded.reload()} />;
  return <ManagePage title="Bắt đầu ươm">
    {!permissions ? <PermissionsPending /> : <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>
      {({ plan, canRecord }) => <Empty icon="zi-calendar" title="Không ghi được từ kế hoạch này"
        text={!canRecord ? "Bạn chưa có quyền ghi đợt ươm ở vùng này."
          : matchesNurseryStartPlan(plan, seedLotId) ? `Kế hoạch ${plan.code} đã hoàn thành hoặc đã hủy.`
            : seedLotId ? `Kế hoạch ${plan.code} không dùng được cho lô giống đã chọn.` : `Kế hoạch ${plan.code} không phải kế hoạch bắt đầu ươm giống.`} />}
    </Loadable>}
  </ManagePage>;
}

function StartForm({ plan, lots, seedLotId, onLocked }: { plan: WorkDayPlan; lots: NurserySeedLot[]; seedLotId: string | null; onLocked: () => void }) {
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const { openSnackbar } = useSnackbar();
  const planLot = plan.sourceSeedLot;
  const [draft, setDraft] = useState<NurseryDraft>(() => ({
    seedLotId: nurseryStartSeedLot(planLot?.id, seedLotId, lots),
    quantity: plan.expectedQuantity != null ? num(plan.expectedQuantity) : "",
    startDate: plan.workDate.slice(0, 10), note: "", keepPhotos: [], photos: [],
  }));
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const [lockAsk, setLockAsk] = useState<PlanLockRequest | null>(null);
  const set = (patch: Partial<NurseryDraft>) => { setDraft((d) => ({ ...d, ...patch })); setError(""); };
  const lot = lots.find((l) => l.id === draft.seedLotId);
  const quantity = parseNumber(draft.quantity);

  const review = () => {
    const problem = planLot && !lot ? `Lô giống ${planLot.code} của kế hoạch không còn trong kho. Hãy sửa kế hoạch.`
      : nurseryDraftError(draft, { most: lot?.onHand ?? null, needLot: !planLot, today: todayIso() });
    setError(problem);
    if (!problem) setAsking(true);
  };

  const save = async () => {
    const batch = await run(async () => {
      try {
        return await startNursery(plan.zone.id, plan.id, !!planLot, draft, plan.responsible.id);
      } catch (e) {
        const request = planLockRequestOf(e);
        if (!request) throw e;
        setLockAsk(request);
        return null;
      }
    });
    setAsking(false);
    if (!batch) return;
    openSnackbar({ text: `Đã bắt đầu đợt ươm ${batch.code}.`, type: "success", duration: 4000 });
    navigate(`/manage/nursery/${batch.id}`, { replace: true });
  };

  return <ManagePage title="Bắt đầu ươm" footer={<Button fullWidth size="large" loading={busy} disabled={busy} onClick={review}>Lưu đợt ươm</Button>}>
    <Facts items={[
      ["Kế hoạch ngày làm", plan.code],
      ["Vùng ươm", plan.zone.name],
      ["Ngày bắt đầu ươm", planLot ? date(plan.workDate) : null],
      ["Lô giống", planLot ? [planLot.code, planLot.name].filter(Boolean).join(" · ") : null],
      ["Còn trong kho", lot ? num(lot.onHand, lot.unit) : null],
      ["Người phụ trách", plan.responsible.name],
      ["Đội làm việc", crewText(plan)],
    ]} />
    <div className="button-stack">
      <div className="card form">
        {!planLot && (lots.length ? <>
          <Select label="Lô giống trong kho" value={draft.seedLotId} placeholder="Chọn lô giống" onChange={(v) => set({ seedLotId: String(v) })} closeOnSelect disabled={busy}>
            {lots.filter((l) => l.onHand > 0).map((l) => <Select.Option key={l.id} value={l.id} title={`${l.code} · ${l.itemName ?? ""} · còn ${num(l.onHand, l.unit)}`} />)}
          </Select>
          {seedLotId && !draft.seedLotId && <p className="form__hint">Lô giống đã chọn không còn trong kho của vùng này. Hãy chọn lô còn giống.</p>}
          <DateField label="Ngày bắt đầu ươm" value={draft.startDate || null} onChange={(startDate) => set({ startDate })} disabled={busy} />
        </> : <p className="form__hint">Vùng này không còn lô giống nào trong kho.</p>)}
        <NumberInput label="Số mảnh vào ươm" decimal value={draft.quantity} onChange={(value) => set({ quantity: value })} disabled={busy}
          helperText={lot ? `Tồn kho của lô: ${num(lot.onHand, lot.unit)}` : undefined} />
        <Input.TextArea label="Ghi chú (không bắt buộc)" value={draft.note} maxLength={NURSERY_LIMITS.note} showCount disabled={busy} onChange={(e) => set({ note: e.target.value })} />
        <PhotoField label="Ảnh hiện trường (bắt buộc)." photos={draft.photos} max={NURSERY_LIMITS.photos} disabled={busy} onChange={(photos) => set({ photos })} />
        <FormError text={error} />
      </div>
    </div>
    <ConfirmSheet visible={asking} busy={busy} title="Bắt đầu ươm?" confirmText="Đúng, bắt đầu ươm"
      message={<p>Lấy {num(quantity, "mảnh")} từ lô {lot?.code ?? planLot?.code} đem ươm ở {plan.zone.name}. Kho trừ số này ngay{lot && quantity !== null ? `, lô còn ${num(lot.onHand - quantity, lot.unit)}` : ""}. Kế hoạch {plan.code} hoàn thành khi lưu.</p>}
      onClose={() => setAsking(false)} onConfirm={() => void save()} />
    <LockPlanSheet request={lockAsk} canLock={canLockPlan(plan)} askText={askResponsibleText(plan)} onClose={() => setLockAsk(null)}
      onLocked={(code) => { setLockAsk(null); openSnackbar({ text: `Đã chốt người ${code}. Bấm lưu để ghi đợt ươm.`, type: "success", duration: 5000 }); onLocked(); }} />
  </ManagePage>;
}
