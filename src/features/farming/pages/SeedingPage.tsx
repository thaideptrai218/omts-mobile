import type { RaftLaneState } from "@/features/farming/models/HarvestPlan";
import type {
  OpenAttendanceEmployee, SeedingCompletionPreview, SeedingDraft, SeedingRecordView, SeedingScreen, SeedLotList,
} from "@/features/farming/models/Seeding";
import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import type { PlanLockRequest } from "@/features/workforce/utils/workPlanText";
import type { Tone } from "@/models/UI";
import { useAtomValue } from "jotai";
import { useState } from "react";
import { Button, Checkbox, Select, useLocation, useNavigate, useParams, useSnackbar } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import DateField from "@/components/DateField/DateField";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import PhotoCapture from "@/components/PhotoCapture/PhotoCapture";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { RecordHistory, RecordHistorySheet } from "@/features/farming/components/RecordHistory/RecordHistory";
import {
  completeSeeding, completionPreview, correctSeeding, CULTIVATION_LIMITS, CYCLE_STATUS, getCycle, raftCycles, raftProgress, recordSeeding, removeSeeding, SEEDING_PHOTOS,
  seedingDraftError, seedingList, seedLots,
} from "@/features/farming/services/cultivationService";
import { lanePercentRefusal, percentText, seedingLimits, unknownShares } from "@/features/farming/utils/lanePercents";
import { openCrewOf } from "@/features/farming/utils/openCrew";
import { freshSeedingList, lanesText, recordLanesText, seedingChoices } from "@/features/farming/utils/seedingLanes";
import { overPlanText, type SeedingOverPlan, seedingOverPlanOf } from "@/features/farming/utils/seedingOverPlan";
import { LockPlanSheet } from "@/features/workforce/components/LockPlanSheet/LockPlanSheet";
import { getWorkDayPlan } from "@/features/workforce/services/workDayPlanService";
import {
  askResponsibleText, canLockPlan, isConfirmed, planLockRequestOf, planStatus, RECORD_LOCK_TEXT, RECORD_NOT_YET_TEXT, recordGate, recordGateHint, workPlansPath,
} from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { isApiError } from "@/services/errors";
import { date, num, todayIso } from "@/utils/format";
import "@/features/farming/styles/laneOptions.scss";

const LANE_STATE: Record<RaftLaneState, [string, Tone]> = {
  NotSeeded: ["Chưa thả giống", "warning"],
  Growing: ["Đang nuôi", "success"],
  BeingHarvested: ["Đang thu hoạch", "neutral"],
  Harvested: ["Đã thu hết", "neutral"],
  OutOfService: ["Ngừng hoạt động", "neutral"],
};

/** Số viết kiểu Việt (dấu phẩy thập phân) cho ô nhập. */
const numberText = (n: number) => String(n).replace(".", ",");

/**
 * Màn Thả giống của một chu kỳ (`/manage/cycles/:cycleId/seeding`) hoặc của một bè (`/manage/rafts/:raftId/seeding`, mở từ kế hoạch): bè có chu kỳ đang mở thì đọc
 * chu kỳ đó; bè chưa có chu kỳ thì đọc các luống của bè, và phiên đầu tiên ghi từ kế hoạch có đợt ươm nguồn sẽ mở chu kỳ.
 */
async function loadScreen(cycleId: string, raftId: string, planId: string | null): Promise<SeedingScreen> {
  const [plan, openId] = await Promise.all([
    planId ? getWorkDayPlan(planId) : Promise.resolve(null),
    cycleId ? Promise.resolve(cycleId) : raftCycles(raftId).then((cycles) => cycles.find((c) => c.statusId === CYCLE_STATUS.open)?.id ?? ""),
  ]);
  if (openId) {
    const [list, cycle] = await Promise.all([seedingList(openId), getCycle(openId)]);
    return { list, cycle, plan };
  }
  return { list: freshSeedingList(await raftProgress(raftId)), cycle: null, plan };
}

/**
 * Giống của phiên lấy từ đợt ươm (không chọn lô giống, không gửi `seedLotId`): phiên mới từ kế hoạch có đợt ươm nguồn, hay chu kỳ gắn đợt ươm; phiên đang sửa thì theo
 * chính phiên đó.
 */
const fromNursery = (screen: SeedingScreen, record: SeedingRecordView | null) =>
  record ? !!record.nurseryBatchId : !!screen.plan?.sourceNurseryBatch || !!screen.list.nurseryBatchId;

/** Phiếu mới: ngày làm của kế hoạch và số mảnh kế hoạch dự kiến. */
const newDraft = (plan: WorkDayPlan | null): SeedingDraft => ({
  seedingDate: plan?.workDate ?? todayIso(),
  seedLotId: "",
  laneNumbers: [],
  quantity: plan?.expectedQuantity != null ? numberText(plan.expectedQuantity) : "",
  percents: {},
  photos: [],
});

const draftOf = (record: SeedingRecordView): SeedingDraft => ({
  seedingDate: record.seedingDate,
  seedLotId: record.nurseryBatchId ? "" : record.seedLot.id,
  laneNumbers: [...record.laneNumbers],
  quantity: numberText(record.quantity),
  percents: Object.fromEntries((record.lanePercents ?? []).map((p) => [p.laneNumber, percentText(p.percent)])),
  photos: [],
});

/**
 * Kế hoạch ngày làm dùng được cho phiên thả giống này: đúng loại Thả giống, đúng bè, đã đủ người (Đủ người hoặc Đang làm).
 * Chuỗi rỗng là dùng được; còn lại là lý do bằng tiếng Việt. Kế hoạch chưa chốt người (máy chủ gọi là chốt lịch, ngày làm từ hôm nay) không nằm ở đây:
 * màn khóa nút "Chốt người trước" và cho chốt ngay.
 */
function planProblem(plan: WorkDayPlan, raftId: string): string {
  if (plan.kind !== "Seeding" || plan.raft?.id !== raftId) return `Kế hoạch ${plan.code} không phải kế hoạch Thả giống của bè này.`;
  if (plan.status === "Staffing" && recordGate(plan, todayIso()) === "open") return `Kế hoạch ${plan.code} chưa đủ người. Mời thêm người hoặc giảm số người cần rồi ghi nhận.`;
  if (plan.status === "Completed" || plan.status === "Cancelled") return `Kế hoạch ${plan.code} đã ${plan.status === "Completed" ? "hoàn thành" : "hủy"} nên không ghi nhận thêm được.`;
  return "";
}

/** Bè chưa có chu kỳ đang mở: chỉ kế hoạch có đợt ươm nguồn mới mở được chu kỳ khi lưu phiên đầu tiên. */
function noCycleProblem(screen: SeedingScreen): string {
  if (screen.cycle) return "";
  if (!screen.plan) return "Bè chưa có chu kỳ nuôi đang mở. Phiên thả giống đầu tiên ghi từ kế hoạch Thả giống có đợt ươm nguồn; lưu phiên sẽ mở chu kỳ cho bè.";
  if (!screen.plan.sourceNurseryBatch) return `Kế hoạch ${screen.plan.code} chưa có đợt ươm nguồn nên chưa mở được chu kỳ nuôi cho bè. Sửa kế hoạch, chọn đợt ươm nguồn rồi ghi nhận.`;
  return "";
}

/** Tên những người đã xác nhận trong kế hoạch: đội làm việc của phiên. */
const crewNames = (plan: WorkDayPlan) => (plan.members ?? []).filter((m) => isConfirmed(m.state)).map((m) => m.name).join(", ");

/**
 * Thả giống của một chu kỳ (CYCLE-02, SCR-CYCLE-02): mỗi phiên treo giống trên một hoặc nhiều luống, kèm "% luống đạt (ước lượng)" của từng luống. Phiên mới chỉ
 * ghi từ một kế hoạch ngày làm Thả giống của bè (`?plan=<id>`, mở từ màn Hôm nay): ngày, đợt ươm nguồn và đội làm việc lấy từ kế hoạch, chỉ xem. Bè chưa có chu kỳ
 * đang mở thì phiên đầu tiên từ kế hoạch có đợt ươm nguồn mở chu kỳ theo loại hàu của đợt ươm.
 */
export default function SeedingPage() {
  const { cycleId: routeCycleId = "", raftId: routeRaftId = "" } = useParams();
  const navigate = useNavigate();
  const planId = new URLSearchParams(useLocation().search).get("plan");
  const data = useLoad(() => loadScreen(routeCycleId, routeRaftId, planId), [routeCycleId, routeRaftId, planId]);
  const owner = !!useAtomValue(permissionsAtom)?.isCooperativeOwner;
  const [lots, setLots] = useState<SeedLotList | null>(null);
  /** null: đang xem; "new": ghi phiên mới; một phiên: đang sửa phiên đó. */
  const [editing, setEditing] = useState<"new" | SeedingRecordView | null>(null);
  /** Phiên không sửa được nữa: bấm vào thì xem lịch sử. */
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [draft, setDraft] = useState(() => newDraft(null));
  const [error, setError] = useState("");
  // Máy chủ từ chối phần trăm của một luống: hiện ngay dưới các ô phần trăm.
  const [percentError, setPercentError] = useState("");
  const [reasonFor, setReasonFor] = useState<"correct" | "remove" | null>(null);
  const [completion, setCompletion] = useState<SeedingCompletionPreview | null>(null);
  // Còn người trong đội chưa chấm công ra (MSG-LABOR-37): Chủ HTX ghi lý do để vẫn đánh dấu xong.
  const [openCrew, setOpenCrew] = useState<OpenAttendanceEmployee[] | null>(null);
  // Kế hoạch cần chốt người (máy chủ từ chối PLAN_NOT_LOCKED, hoặc người dùng chọn chốt ngay); phiếu đang nhập được giữ nguyên.
  const [lockAsk, setLockAsk] = useState<PlanLockRequest | null>(null);
  // Phiên làm chu kỳ vượt lượng giống dự kiến: hỏi lý do rồi gửi lại. `correction` là lý do sửa đã nhập; null khi ghi phiên mới.
  const [overPlan, setOverPlan] = useState<(SeedingOverPlan & { correction: string | null }) | null>(null);
  const { busy, run } = useAction();
  const { openSnackbar } = useSnackbar();

  const openForm = async (screen: SeedingScreen, record: SeedingRecordView | null) => {
    if (!fromNursery(screen, record) && !lots) {
      const found = await run(() => seedLots(screen.list.raftId));
      if (!found) return;
      setLots(found);
    }
    setDraft(record ? draftOf(record) : newDraft(screen.plan));
    setError("");
    setPercentError("");
    setEditing(record ?? "new");
  };

  const close = () => { setEditing(null); setError(""); setPercentError(""); };

  const review = async () => {
    const screen = data.data;
    if (!screen || !editing) return;
    const record = editing === "new" ? null : editing;
    const problem = seedingDraftError(draft, {
      cycleStart: screen.cycle?.startDate ?? "", isNew: !record, fromNursery: fromNursery(screen, record), limits: seedingLimits(screen.list.lanes, record),
      optional: unknownShares(record),
    });
    setError(problem);
    setPercentError("");
    if (problem || busy) return;
    if (record) { setReasonFor("correct"); return; }
    if (!planId) { setError("Cần kế hoạch ngày làm Thả giống để ghi phiên mới. Mở Hôm nay và chọn kế hoạch của bè."); return; }
    await saveNew(null);
  };

  /** Ghi phiên mới; `overPlanReason` khác null là người dùng đã đồng ý vượt lượng giống dự kiến. */
  const saveNew = async (overPlanReason: string | null): Promise<boolean> => {
    const screen = data.data;
    if (!screen || !planId) return false;
    // Không truyền chữ thành công cho `run`: bị từ chối vì chưa chốt người hay vì phần trăm cũng trả về null mà không phải đã lưu.
    const saved = await run(async () => {
      try {
        return await recordSeeding(screen.list.raftId, draft, planId, overPlanReason);
      } catch (e) {
        const over = seedingOverPlanOf(e);
        if (over) { setOverPlan({ ...over, correction: null }); return null; }
        const request = planLockRequestOf(e);
        if (request) { setOverPlan(null); setLockAsk(request); return null; }
        const percent = lanePercentRefusal(e);
        if (percent) { setOverPlan(null); setPercentError(percent); return null; }
        throw e;
      }
    });
    if (!saved) return false;
    setOverPlan(null);
    openSnackbar({ text: saved.cycleStarted ? "Đã lưu phiên thả giống và mở chu kỳ nuôi cho bè." : "Đã lưu phiên thả giống.", type: "success", duration: 4000 });
    close();
    if (saved.offerMarkComplete) { await data.reload(); await askCompletion(saved.record.cycleId); return true; }
    // Kế hoạch đã hoàn thành cùng phiên này: về chi tiết kế hoạch để thấy bản ghi.
    navigate(workPlansPath(screen.plan?.workDate ?? todayIso(), planId), { replace: true });
    return true;
  };

  const locked = async (planCode: string) => {
    setLockAsk(null);
    openSnackbar({ text: `Đã chốt người ${planCode}. Bấm lưu để ghi phiên thả giống.`, type: "success", duration: 5000 });
    await data.reload();
  };

  const withReason = async (reason: string, overPlanReason: string | null = null): Promise<boolean> => {
    if (!editing || editing === "new") return false;
    let done: boolean | undefined;
    if (reasonFor === "correct" || overPlanReason !== null) {
      done = await run(async () => {
        try {
          await correctSeeding(editing, draft, reason, overPlanReason);
          return true;
        } catch (e) {
          const over = seedingOverPlanOf(e);
          if (over) { setReasonFor(null); setOverPlan({ ...over, correction: reason }); return false; }
          const percent = lanePercentRefusal(e);
          if (!percent) throw e;
          setReasonFor(null);
          setOverPlan(null);
          setPercentError(percent);
          return false;
        }
      });
      if (done) openSnackbar({ text: "Đã sửa phiên thả giống.", type: "success", duration: 4000 });
    } else {
      done = await run(async () => { await removeSeeding(editing, reason); return true; }, "Đã xóa phiên thả giống.");
    }
    if (!done) return false;
    setReasonFor(null);
    setOverPlan(null);
    close();
    await data.reload();
    return true;
  };

  const askCompletion = async (cycleId: string) => {
    const preview = await run(() => completionPreview(cycleId));
    if (preview) setCompletion(preview);
  };

  /** Đánh dấu thả giống xong; `approvalReason` khác null là Chủ HTX cho hoàn tất dù còn người chưa chấm công ra. */
  const complete = async (approvalReason: string | null): Promise<boolean> => {
    const preview = completion;
    if (!preview) return false;
    const result = await run(async () => {
      try {
        await completeSeeding(preview.cycleId, {
          rowVersion: preview.cycleRowVersion, confirmEmpty: preview.seededCount === 0, ownerApproved: approvalReason !== null, approvalReason,
        });
        return "done" as const;
      } catch (e) {
        const crew = openCrewOf(e);
        if (crew) return crew;
        // Vừa có người xóa hết phiên: hỏi lại với câu "chưa luống nào có giống".
        if (isApiError(e, "MSG-CYCLE-01")) return "ask-again" as const;
        throw e;
      }
    });
    if (result === "done") {
      openSnackbar({ text: "Đã đánh dấu thả giống xong.", type: "success", duration: 4000 });
      setCompletion(null);
      setOpenCrew(null);
      await data.reload();
      return true;
    }
    if (result === "ask-again") { await askCompletion(preview.cycleId); return false; }
    if (Array.isArray(result)) {
      if (owner) { setOpenCrew(result); return false; }
      setCompletion(null);
      const names = result.map((e) => e.name).join(", ");
      openSnackbar({
        text: `${names ? `${names} chưa chấm công ra` : "Còn người trong đội chưa chấm công ra"}. Hãy chấm công ra cho đội ở kế hoạch ngày làm rồi đánh dấu thả giống xong. Không chấm công ra được thì nhờ Chủ HTX đánh dấu kèm lý do.`,
        type: "error", duration: 10000,
      });
    }
    return false;
  };

  const loaded = data.data;
  const raftId = loaded?.list.raftId ?? routeRaftId;
  // Chân trang dính chỉ giữ nút chính; nút xóa và nút quay lại nằm cuối phiếu để không che nội dung.
  const blocked = loaded ? (loaded.plan ? planProblem(loaded.plan, raftId) : "") || noCycleProblem(loaded) : "";
  const gate = loaded?.plan && !blocked ? recordGate(loaded.plan, todayIso()) : "open";
  const lockRequest = (plan: WorkDayPlan): PlanLockRequest => ({ planId: plan.id, planCode: plan.code, sentence: recordGateHint(plan, "needsLock", "ghi phiên thả giống") });
  const footer = !loaded ? undefined : editing ? (
    <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void review()}>{editing === "new" ? "Lưu phiên thả giống" : "Lưu thay đổi"}</Button>
  ) : loaded.list.canRecord || loaded.list.canMarkComplete ? (
    <div className="sheet-actions">
      {loaded.list.canRecord && (loaded.plan
        ? gate === "notYet"
          ? <Button fullWidth size="large" disabled>{RECORD_NOT_YET_TEXT}</Button>
          : gate === "needsLock"
            // Người chốt được chỉ thấy "Chốt người ngay" (một nút, vừa màn 320px); người không chốt được thấy nút khóa và lời nhờ người phụ trách.
            ? loaded.plan?.allowed.canLock
              ? <Button fullWidth size="large" disabled={busy} onClick={() => setLockAsk(lockRequest(loaded.plan!))}>Chốt người ngay</Button>
              : <Button fullWidth size="large" disabled>{RECORD_LOCK_TEXT}</Button>
            : !blocked && <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void openForm(loaded, null)}>Ghi phiên thả giống</Button>
        : <Button fullWidth size="large" disabled={busy} onClick={() => navigate("/manage/work-plans")}>Chọn kế hoạch Thả giống</Button>)}
      {loaded.list.canMarkComplete && loaded.cycle && (
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => void askCompletion(loaded.cycle!.id)}>Đánh dấu thả giống xong</Button>
      )}
    </div>
  ) : undefined;

  return (
    <ManagePage title={loaded ? `Thả giống bè ${loaded.list.raftCode}` : "Thả giống"} footer={footer} onBack={editing ? close : undefined}>
      <Loadable data={loaded} error={data.error} reload={() => void data.reload()}>
        {(screen) => {
          const { list, cycle, plan } = screen;
          return editing ? (
            <>
              <SeedingForm screen={screen} lots={lots} draft={draft} editing={editing === "new" ? null : editing} busy={busy} error={error} percentError={percentError}
                onChange={(d) => { setDraft(d); setError(""); setPercentError(""); }} />
              <div className="button-stack">
                {editing !== "new" && <RecordHistory kind="seeding-records" id={editing.id} />}
                {editing !== "new" && <Button fullWidth size="large" variant="tertiary" type="danger" disabled={busy} onClick={() => setReasonFor("remove")}>Xóa phiên này</Button>}
                <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={close}>Không, quay lại</Button>
              </div>
            </>
          ) : (
            <>
              {plan && <Facts items={[
                ["Kế hoạch ngày làm", `${plan.code} · ${planStatus(plan.status).text}`],
                ["Ngày làm", date(plan.workDate)],
                ["Đợt ươm nguồn", plan.sourceNurseryBatch?.code ?? null],
                ["Đội làm việc", crewNames(plan) || "Chưa có người xác nhận"],
              ]} />}
              {blocked && <p className="form__hint" role="alert">{blocked}</p>}
              {plan && gate !== "open" && <p className="form__hint" role="alert">{recordGateHint(plan, gate, "ghi phiên thả giống")}</p>}
              {!plan && cycle && list.canRecord && <p className="form__hint">Phiên thả giống mới ghi từ kế hoạch ngày làm Thả giống của bè. Bấm “Chọn kế hoạch Thả giống” để mở Hôm nay.</p>}
              <Facts items={[
                ["Chu kỳ bắt đầu", cycle ? date(cycle.startDate) : "Bè chưa có chu kỳ đang mở"],
                ["Loại hàu nuôi", list.productName ?? cycle?.productName ?? null],
                ["Đợt ươm của chu kỳ", list.nurseryCode],
                ["Kho ươm còn", list.nurseryRemaining !== null ? num(list.nurseryRemaining, "mảnh") : null],
                ["Đã thả giống", `${num(list.seededCount)} trên ${num(list.laneCount, "luống")}`],
                ["Chưa thả", list.notSeededLanes.length ? lanesText(list.notSeededLanes) : "Đã thả đủ các luống"],
                ["Thả giống xong", list.seedingCompletedOn ? date(list.seedingCompletedOn) : "Chưa đánh dấu"],
              ]} />
              {cycle && !list.canRecord && !cycle.closeDate && <p className="form__hint">Chưa ghi được phiên mới: chu kỳ phải đang mở trên bè đang dùng, chưa đánh dấu thả giống xong và còn luống chưa thả đủ.</p>}
              <Section title="Các luống">
                {list.lanes.length ? (
                  <Rows>
                    {list.lanes.map((lane) => {
                      const [text, tone] = LANE_STATE[lane.state] ?? ["Khác", "neutral"];
                      const meta = lane.isDamaged ? "Đang hỏng, không thả giống được" : lane.seededPercent > 0 ? `Đã thả ${percentText(lane.seededPercent)}%` : undefined;
                      return <Row key={lane.id} title={`Luống ${lane.laneNumber}`} meta={meta} badge={<Badge text={text} tone={tone} />} />;
                    })}
                  </Rows>
                ) : (
                  <Empty title="Bè chưa có luống" />
                )}
              </Section>
              {list.lots.length > 0 && (
                <Section title="Tổng theo lô giống">
                  <Rows>
                    {list.lots.map((lot) => (
                      <Row key={lot.seedLotId} title={`Lô ${lot.code}`} meta={lot.itemName ?? undefined} value={num(lot.quantity, lot.unit)} />
                    ))}
                  </Rows>
                </Section>
              )}
              <Section title="Các phiên thả giống">
                {list.records.length ? (
                  <Rows>
                    {list.records.map((record) => (
                      <Row key={record.id} title={`${date(record.seedingDate)} · ${record.nurseryCode ? `đợt ươm ${record.nurseryCode}` : `lô ${record.seedLot.code}`}`}
                        meta={`${recordLanesText(record)} · ${num(record.quantity, record.nurseryBatchId ? "mảnh" : record.seedLot.unit)}${record.recordedByName ? ` · ${record.recordedByName} ghi` : ""}`}
                        badge={record.canCorrect ? <Badge text="Sửa được" tone="neutral" /> : undefined}
                        onClick={record.canCorrect ? () => void openForm(screen, record) : () => setHistoryId(record.id)} />
                    ))}
                  </Rows>
                ) : (
                  <Empty title="Chưa có phiên thả giống" text="Bấm Ghi phiên thả giống sau khi treo giống lên luống." />
                )}
              </Section>
            </>
          );
        }}
      </Loadable>
      <RecordHistorySheet kind="seeding-records" id={historyId} onClose={() => setHistoryId(null)} />
      <ReasonSheet visible={reasonFor !== null} busy={busy} required maxLength={CULTIVATION_LIMITS.reason} danger={reasonFor === "remove"}
        title={reasonFor === "remove" ? "Xóa phiên thả giống này?" : "Lưu thay đổi của phiên?"}
        intro={reasonFor === "remove" ? "Phiên bị xóa vẫn còn trong lịch sử thao tác cùng lý do." : "Ghi lý do sửa để người khác hiểu vì sao số liệu đổi."}
        confirmText={reasonFor === "remove" ? "Xóa phiên" : "Lưu thay đổi"} onClose={() => setReasonFor(null)} onConfirm={(reason) => withReason(reason)} />
      <ReasonSheet visible={overPlan !== null} busy={busy} required maxLength={CULTIVATION_LIMITS.reason} title="Vượt lượng giống dự kiến"
        intro={overPlan ? overPlanText(overPlan) : undefined} confirmText="Vẫn lưu phiên" onClose={() => setOverPlan(null)}
        onConfirm={(reason) => overPlan?.correction != null ? withReason(overPlan.correction, reason) : saveNew(reason)} />
      <LockPlanSheet request={lockAsk} canLock={canLockPlan(loaded?.plan)} askText={askResponsibleText(loaded?.plan)} onClose={() => setLockAsk(null)} onLocked={(code) => void locked(code)} />
      <ConfirmSheet visible={completion !== null && openCrew === null} busy={busy} title="Đánh dấu thả giống xong?" confirmText="Đúng, đã thả xong"
        message={completion && (
          completion.seededCount === 0
            ? <p>Chưa luống nào của bè {completion.raftCode} có giống. Vẫn đánh dấu thả giống xong? Chủ HTX sẽ nhận thông báo để kiểm tra.</p>
            : completion.notSeededLanes.length
              ? <p>Còn {lanesText(completion.notSeededLanes)} chưa thả giống. Vẫn đánh dấu thả giống xong? Chủ HTX sẽ nhận thông báo.</p>
              : <p>Đã thả giống đủ {num(completion.laneCount, "luống")}. Chủ HTX sẽ nhận thông báo.</p>
        )}
        onClose={() => setCompletion(null)} onConfirm={() => void complete(null)} />
      <ReasonSheet visible={openCrew !== null} busy={busy} required maxLength={CULTIVATION_LIMITS.approvalReason}
        title="Vẫn đánh dấu thả giống xong?"
        intro={`${openCrew?.length ? openCrew.map((e) => e.name).join(", ") : "Còn người trong đội"} chưa chấm công ra. Chủ HTX vẫn đánh dấu xong được, kèm lý do; lý do được lưu trong lịch sử thao tác.`}
        confirmText="Đánh dấu xong" onClose={() => { setOpenCrew(null); setCompletion(null); }} onConfirm={(reason) => complete(reason)} />
    </ManagePage>
  );
}

/**
 * Phiếu một phiên: ngày thả, nguồn giống (đợt ươm của kế hoạch hay chu kỳ, hoặc lô giống), các luống với "% luống đạt (ước lượng)" của từng luống, lượng giống và ảnh
 * tại bè. Phiên mới từ kế hoạch thì ngày, đợt ươm nguồn và đội lấy theo kế hoạch, chỉ xem.
 */
function SeedingForm({ screen, lots, draft, editing, busy, error, percentError, onChange }: {
  screen: SeedingScreen;
  lots: SeedLotList | null;
  draft: SeedingDraft;
  editing: SeedingRecordView | null;
  busy: boolean;
  error: string;
  percentError: string;
  onChange: (draft: SeedingDraft) => void;
}) {
  const { list, cycle, plan } = screen;
  const set = (patch: Partial<SeedingDraft>) => onChange({ ...draft, ...patch });
  const nursery = fromNursery(screen, editing);
  const fromPlan = !editing && !!plan;
  const limits = seedingLimits(list.lanes, editing);
  const optional = unknownShares(editing);
  // Phiên đang sửa giữ được các luống của chính nó, dù các luống đó đã đủ 100%.
  const choices = seedingChoices(list, editing?.laneNumbers);
  const lanes = list.lanes.filter((l) => choices.includes(l.laneNumber));
  const options = lots?.lots ?? [];
  const option = options.find((l) => l.id === draft.seedLotId);
  const unit = nursery ? "mảnh" : option?.unit ?? (editing?.seedLot.id === draft.seedLotId ? editing.seedLot.unit : null);
  const source = nursery ? (fromPlan ? plan?.sourceNurseryBatch?.code : editing?.nurseryCode ?? list.nurseryCode) : null;
  const toggle = (n: number, on: boolean) => {
    const laneNumbers = on ? [...draft.laneNumbers.filter((x) => x !== n), n].sort((a, b) => a - b) : draft.laneNumbers.filter((x) => x !== n);
    // Luống mới chọn lấy sẵn phần còn lại của luống; giảm được nhưng không vượt.
    const percents = on && !draft.percents[n] && limits[n] !== undefined ? { ...draft.percents, [n]: percentText(limits[n]) } : draft.percents;
    set({ laneNumbers, percents });
  };
  let step = 0;
  const next = () => ++step;

  return (
    <div className="card form">
      {fromPlan && plan && <>
        <p className="form__intro">Đội làm việc theo kế hoạch {plan.code} (chỉ xem)</p>
        <p>{crewNames(plan) || "Kế hoạch chưa có người xác nhận."}</p>
      </>}
      {fromPlan && plan ? (
        <p className="form__hint">{next()}. Ngày thả giống: {date(plan.workDate)} (ngày làm của kế hoạch).</p>
      ) : (
        <DateField label={`${next()}. Ngày thả giống`} value={draft.seedingDate || null} onChange={(seedingDate) => set({ seedingDate })} disabled={busy} />
      )}
      {cycle && draft.seedingDate && draft.seedingDate < cycle.startDate && <p className="form__hint">Chu kỳ bắt đầu ngày {date(cycle.startDate)}.</p>}
      {nursery ? (
        <p className="form__hint">
          {next()}. Giống lấy từ đợt ươm{source ? ` ${source}` : ""}{fromPlan && plan?.product?.name ? ` · ${plan.product.name}` : list.productName ? ` · ${list.productName}` : ""}. Không cần chọn lô giống.
        </p>
      ) : options.length ? (
        <Select label={`${next()}. Lô giống đã thả`} value={draft.seedLotId} onChange={(v) => set({ seedLotId: String(v) })} closeOnSelect disabled={busy}>
          {options.map((l) => (
            <Select.Option key={l.id} value={l.id}
              title={`${l.code}${l.itemName ? ` · ${l.itemName}` : ""} · ${l.supplierName}${l.boughtForThisRaft ? " · mua cho bè này" : ""}`} />
          ))}
        </Select>
      ) : (
        <p className="form__hint" role="alert">{next()}. Chưa có lô giống để chọn: cần hoàn tất phiếu nhập hàng của giống trước.</p>
      )}
      {option && (
        <p className="form__hint">Lô nhập {num(option.quantityReceived, option.unit)} ngày {date(option.receivedDate)}, đã thả {num(option.quantitySeeded, option.unit)} (chỉ để tham khảo).</p>
      )}
      <p className="form__intro">{next()}. Các luống đã treo giống trong phiên này</p>
      {lanes.length ? lanes.map((lane) => (
        <div key={lane.id} className="harvest-lane">
          <Checkbox className="harvest-option" value={`lane-${lane.laneNumber}`} checked={draft.laneNumbers.includes(lane.laneNumber)} disabled={busy}
            onChange={(e) => toggle(lane.laneNumber, e.target.checked)}>
            Luống {lane.laneNumber}{lane.seededPercent > 0 ? ` (đã thả ${percentText(lane.seededPercent)}%)` : ""}
          </Checkbox>
        </div>
      )) : <p className="form__hint">Không còn luống nào thả được: luống đã đủ 100%, đang hỏng hoặc ngừng hoạt động.</p>}
      {draft.laneNumbers.length > 0 && <>
        <p className="form__intro">{next()}. % luống đạt (ước lượng)</p>
        <p className="form__hint">Ước lượng bằng mắt phần luống đã treo giống trong phiên này, không liên quan số mảnh. Sẵn là phần còn lại của luống; giảm được nhưng không vượt phần còn lại.</p>
        {draft.laneNumbers.map((n) => (
          <NumberInput key={`percent-${n}`} label={`Luống ${n} (%)`} decimal value={draft.percents[n] ?? ""} disabled={busy}
            helperText={optional.includes(n) ? "Phiên ghi trước khi có phần trăm: để trống thì giữ phần cũ của luống." : limits[n] !== undefined && limits[n] < 100 ? `Còn ${percentText(limits[n])}% có thể thả.` : undefined}
            onChange={(v) => set({ percents: { ...draft.percents, [n]: v } })} />
        ))}
        <FormError text={percentError} />
      </>}
      <NumberInput label={nursery ? `${next()}. Số mảnh lấy hôm nay` : `${next()}. Lượng giống đã thả${unit ? ` (${unit})` : ""}`} decimal value={draft.quantity} disabled={busy}
        helperText={nursery
          ? `Số mảnh lấy từ kho ươm (ước tính), tổng của cả phiên.${!fromPlan && list.nurseryRemaining !== null ? ` Kho ươm còn ${num(list.nurseryRemaining + (editing?.quantity ?? 0), "mảnh")}.` : ""}`
          : "Tổng của cả phiên, không chia theo từng luống."}
        onChange={(quantity) => set({ quantity })} />
      {!editing && <>
        <p className="form__intro">{next()}. Ảnh tại bè (bắt buộc, từ 1 đến {SEEDING_PHOTOS} ảnh). Đã có {draft.photos.length} ảnh.</p>
        {draft.photos.map((photo, i) => (
          <div key={`${i}-${photo.size}`} className="harvest-lane">
            <p>Ảnh {i + 1} · {Math.max(1, Math.round(photo.size / 1024))} KB</p>
            <Button size="small" variant="tertiary" type="danger" disabled={busy} onClick={() => set({ photos: draft.photos.filter((_, j) => j !== i) })}>Bỏ ảnh</Button>
          </div>
        ))}
        {draft.photos.length < SEEDING_PHOTOS && <PhotoCapture label="Chụp ảnh tại bè" disabled={busy} onPhoto={(photo) => set({ photos: [...draft.photos, photo] })} />}
      </>}
      <FormError text={error} />
    </div>
  );
}
