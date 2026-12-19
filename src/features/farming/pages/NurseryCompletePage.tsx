import type { NurseryBatch, NurseryCompletion } from "@/features/farming/models/Nursery";
import type { OpenAttendanceEmployee } from "@/features/farming/models/Seeding";
import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import type { PlanLockRequest } from "@/features/workforce/utils/workPlanText";
import { useAtomValue } from "jotai";
import { useState } from "react";
import { Button, useLocation, useNavigate, useParams, useSnackbar } from "zmp-ui";

import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import DateField from "@/components/DateField/DateField";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { PhotoField } from "@/components/PhotoField/PhotoField";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { CULTIVATION_LIMITS } from "@/features/farming/services/cultivationService";
import { completeNursery, getNurseryBatch } from "@/features/farming/services/nurseryService";
import { completionError, NURSERY_LIMITS, pieces } from "@/features/farming/utils/nurseryText";
import { openCrewNames, openCrewOf } from "@/features/farming/utils/openCrew";
import { LockPlanSheet } from "@/features/workforce/components/LockPlanSheet/LockPlanSheet";
import { getWorkDayPlan } from "@/features/workforce/services/workDayPlanService";
import { askResponsibleText, canLockPlan, crewText, planLockRequestOf } from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { date, parseNumber, todayIso } from "@/utils/format";

/**
 * Hoàn tất ươm (NURSERY-03), mở thẳng từ đợt ươm: ghi số mảnh sống sót đếm bằng mắt, ngày và ảnh, không cần kế hoạch hay nhân công.
 * Kế hoạch Hoàn tất ươm lập từ trước vẫn mở được (`?plan=<id>`): ngày và đội theo kế hoạch, kế hoạch xong khi lưu; còn người chưa chấm công ra thì chỉ
 * Chủ HTX hoàn tất được, kèm lý do.
 */
export default function NurseryCompletePage() {
  const { id = "" } = useParams();
  const planId = new URLSearchParams(useLocation().search).get("plan");
  const loaded = useLoad(async () => {
    const [batch, plan] = await Promise.all([getNurseryBatch(id), planId ? getWorkDayPlan(planId) : Promise.resolve(null)]);
    return { batch, plan };
  }, [id, planId]);
  if (loaded.data?.batch.canComplete) return <CompleteForm {...loaded.data} onLocked={() => void loaded.reload()} />;
  return <ManagePage title="Hoàn tất ươm">
    <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>
      {({ batch }) => <Empty icon="zi-lock" title="Không hoàn tất được" text={`Đợt ươm ${batch.code} không còn đang ươm, hoặc bạn không có quyền ghi ở vùng này.`} />}
    </Loadable>
  </ManagePage>;
}

function CompleteForm({ batch, plan, onLocked }: { batch: NurseryBatch; plan: WorkDayPlan | null; onLocked: () => void }) {
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const { openSnackbar } = useSnackbar();
  const owner = !!useAtomValue(permissionsAtom)?.isCooperativeOwner;
  const [draft, setDraft] = useState<NurseryCompletion>(() => ({
    survivors: "", completedOn: plan ? plan.workDate.slice(0, 10) : todayIso(), photos: [], planId: plan?.id ?? null, approvalReason: null,
  }));
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const [openCrew, setOpenCrew] = useState<OpenAttendanceEmployee[] | null>(null);
  const [lockAsk, setLockAsk] = useState<PlanLockRequest | null>(null);
  const set = (patch: Partial<NurseryCompletion>) => { setDraft((d) => ({ ...d, ...patch })); setError(""); };
  const survivors = parseNumber(draft.survivors);

  const review = () => {
    const problem = completionError(batch, draft, todayIso());
    setError(problem);
    if (!problem) setAsking(true);
  };

  const save = async (approvalReason: string | null): Promise<boolean> => {
    const saved = await run(async () => {
      try {
        return await completeNursery(batch, { ...draft, approvalReason });
      } catch (e) {
        const request = planLockRequestOf(e);
        if (request) { setLockAsk(request); return null; }
        const crew = openCrewOf(e);
        // Chỉ Chủ HTX hoàn tất được khi còn người chưa ra ca; người khác thấy câu nhắc chấm công ra trước.
        if (!crew || !owner) throw e;
        setOpenCrew(crew);
        return null;
      }
    });
    setAsking(false);
    if (!saved) return false;
    openSnackbar({ text: `Đã hoàn tất đợt ươm ${saved.code}. Đợt ươm đã sẵn sàng để thả giống.`, type: "success", duration: 5000 });
    navigate(`/manage/nursery/${saved.id}`, { replace: true });
    return true;
  };

  return <ManagePage title={`Hoàn tất ${batch.code}`} footer={<Button fullWidth size="large" loading={busy} disabled={busy} onClick={review}>Hoàn tất ươm</Button>}>
    <Facts items={[
      ["Kế hoạch ngày làm", plan?.code ?? null],
      ["Vùng ươm", batch.zoneName],
      ["Lô giống", batch.seedLot.code],
      ["Bắt đầu ươm", date(batch.startDate)],
      ["Vào ươm", pieces(batch.quantityIn)],
      ["Ngày hoàn tất", plan ? date(plan.workDate) : null],
      ["Đội làm việc", plan ? crewText(plan) : null],
    ]} />
    <div className="button-stack">
      <div className="card form">
        <NumberInput label="Số mảnh sống sót (ước tính)" decimal value={draft.survivors} onChange={(value) => set({ survivors: value })} disabled={busy} helperText={`Từ 0 đến ${pieces(batch.quantityIn)}`} />
        {!plan && <DateField label="Ngày hoàn tất" value={draft.completedOn || null} onChange={(completedOn) => set({ completedOn })} disabled={busy} />}
        <PhotoField label="Ảnh hoàn tất ươm (bắt buộc)." photos={draft.photos} max={NURSERY_LIMITS.photos} disabled={busy} onChange={(photos) => set({ photos })} />
        <FormError text={error} />
      </div>
    </div>
    <ConfirmSheet visible={asking} busy={busy} title="Hoàn tất ươm?" confirmText="Đúng, hoàn tất"
      message={<p>Sống sót {pieces(survivors)}, hao hụt {pieces(batch.quantityIn - (survivors ?? 0))} (ước tính). Sau khi hoàn tất, đợt ươm chờ thả xuống bè và không sửa lại số vào ươm được.</p>}
      onClose={() => setAsking(false)} onConfirm={() => void save(null)} />
    <ReasonSheet visible={openCrew !== null} busy={busy} required maxLength={CULTIVATION_LIMITS.approvalReason} title="Vẫn hoàn tất ươm?" confirmText="Hoàn tất ươm"
      intro={`${openCrewNames(openCrew ?? [])} chưa chấm công ra. Chủ HTX vẫn hoàn tất được, kèm lý do; lý do được lưu trong lịch sử thao tác.`}
      onClose={() => setOpenCrew(null)} onConfirm={(reason) => save(reason)} />
    <LockPlanSheet request={lockAsk} canLock={canLockPlan(plan)} askText={askResponsibleText(plan)} onClose={() => setLockAsk(null)}
      onLocked={(code) => { setLockAsk(null); openSnackbar({ text: `Đã chốt người ${code}. Bấm lại để hoàn tất ươm.`, type: "success", duration: 5000 }); onLocked(); }} />
  </ManagePage>;
}
