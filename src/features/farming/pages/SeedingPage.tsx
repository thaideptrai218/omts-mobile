import type { LaneState } from "@/features/farming/models/Harvest";
import type { SeedingCompletionPreview, SeedingDraft, SeedingList, SeedingRecordView, SeedLotList } from "@/features/farming/models/Seeding";
import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import type { PlanLockRequest } from "@/features/workforce/utils/workPlanText";
import type { Tone } from "@/models/UI";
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
import {
  completeSeeding, completionPreview, correctSeeding, CULTIVATION_LIMITS, getCycle, recordSeeding, removeSeeding, SEEDING_PHOTOS, seedingDraftError, seedingList, seedLots,
} from "@/features/farming/services/cultivationService";
import { LockPlanSheet } from "@/features/workforce/components/LockPlanSheet/LockPlanSheet";
import { getWorkDayPlan } from "@/features/workforce/services/workDayPlanService";
import {
  askResponsibleText, canLockPlan, isConfirmed, planLockRequestOf, planStatus, RECORD_LOCK_TEXT, RECORD_NOT_YET_TEXT, recordGate, recordGateHint, workPlansPath,
} from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { date, num, todayIso } from "@/utils/format";
import "@/features/farming/styles/laneOptions.scss";

const LANE_STATE: Record<LaneState, [string, Tone]> = {
  NotSeeded: ["Chưa thả giống", "warning"],
  Growing: ["Đang nuôi", "success"],
  BeingHarvested: ["Đang thu hoạch", "neutral"],
  Harvested: ["Đã thu hết", "neutral"],
};

const emptyDraft = (): SeedingDraft => ({ seedingDate: todayIso(), seedLotId: "", laneNumbers: [], quantity: "", photos: [] });

const draftOf = (record: SeedingRecordView): SeedingDraft => ({
  seedingDate: record.seedingDate, seedLotId: record.seedLot.id, laneNumbers: [...record.laneNumbers], quantity: String(record.quantity).replace(".", ","), photos: [],
});

/**
 * Kế hoạch ngày làm dùng được cho phiên thả giống này: đúng loại Thả giống, đúng bè, đã đủ người (Đủ người hoặc Đang làm).
 * Chuỗi rỗng là dùng được; còn lại là lý do bằng tiếng Việt. Kế hoạch chưa chốt lịch (máy chủ có chốt lịch, ngày làm từ hôm nay) không nằm ở đây:
 * màn khóa nút "Chốt lịch trước" và cho chốt ngay.
 */
function planProblem(plan: WorkDayPlan, raftId: string): string {
  if (plan.kind !== "Seeding" || plan.raft?.id !== raftId) return `Kế hoạch ${plan.code} không phải kế hoạch Thả giống của bè này.`;
  if (plan.status === "Staffing" && recordGate(plan, todayIso()) === "open") return `Kế hoạch ${plan.code} chưa đủ người. Mời thêm người hoặc giảm số người cần rồi ghi nhận.`;
  if (plan.status === "Completed" || plan.status === "Cancelled") return `Kế hoạch ${plan.code} đã ${plan.status === "Completed" ? "hoàn thành" : "hủy"} nên không ghi nhận thêm được.`;
  return "";
}

/** Tên những người đã xác nhận trong kế hoạch: đội làm việc của phiên. */
const crewNames = (plan: WorkDayPlan) => (plan.members ?? []).filter((m) => isConfirmed(m.state)).map((m) => m.name).join(", ");

const lanesText = (lanes: number[]) => (lanes.length ? `luống ${lanes.join(", ")}` : "không còn luống nào");

/**
 * Thả giống của một chu kỳ (CYCLE-02, SCR-CYCLE-02): mỗi phiên là một lô giống treo trên một hoặc nhiều luống. Phiên mới chỉ
 * ghi từ một kế hoạch ngày làm Thả giống của bè (`?plan=<id>`, mở từ màn Hôm nay): đội làm việc lấy từ kế hoạch, chỉ xem.
 */
export default function SeedingPage() {
  const { cycleId = "" } = useParams();
  const navigate = useNavigate();
  const planId = new URLSearchParams(useLocation().search).get("plan");
  const data = useLoad(async () => {
    const [list, cycle, plan] = await Promise.all([seedingList(cycleId), getCycle(cycleId), planId ? getWorkDayPlan(planId) : Promise.resolve(null)]);
    return { list, cycle, plan };
  }, [cycleId, planId]);
  const [lots, setLots] = useState<SeedLotList | null>(null);
  /** null: đang xem; "new": ghi phiên mới; một phiên: đang sửa phiên đó. */
  const [editing, setEditing] = useState<"new" | SeedingRecordView | null>(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [error, setError] = useState("");
  const [reasonFor, setReasonFor] = useState<"correct" | "remove" | null>(null);
  const [completion, setCompletion] = useState<SeedingCompletionPreview | null>(null);
  // Kế hoạch cần chốt lịch (máy chủ từ chối PLAN_NOT_LOCKED, hoặc người dùng chọn chốt ngay); phiếu đang nhập được giữ nguyên.
  const [lockAsk, setLockAsk] = useState<PlanLockRequest | null>(null);
  const { busy, run } = useAction();
  const { openSnackbar } = useSnackbar();

  const openForm = async (list: SeedingList, record: SeedingRecordView | null) => {
    const found = lots ?? (await run(() => seedLots(list.raftId)));
    if (!found) return;
    setLots(found);
    setDraft(record ? draftOf(record) : emptyDraft());
    setError("");
    setEditing(record ?? "new");
  };

  const close = () => { setEditing(null); setError(""); };

  const review = async () => {
    const problem = seedingDraftError(draft, data.data?.cycle.startDate ?? "", editing === "new");
    setError(problem);
    if (problem || busy) return;
    if (editing !== "new") { setReasonFor("correct"); return; }
    if (!planId) { setError("Cần kế hoạch ngày làm Thả giống để ghi phiên mới. Mở Hôm nay và chọn kế hoạch của bè."); return; }
    // Không truyền chữ thành công cho `run`: bị từ chối vì chưa chốt lịch cũng trả về null mà không phải đã lưu.
    const saved = await run(async () => {
      try {
        return await recordSeeding(cycleId, draft, planId);
      } catch (e) {
        const request = planLockRequestOf(e);
        if (!request) throw e;
        setLockAsk(request);
        return null;
      }
    });
    if (!saved) return;
    openSnackbar({ text: "Đã lưu phiên thả giống.", type: "success", duration: 4000 });
    close();
    if (saved.offerMarkComplete) { await data.reload(); await askCompletion(); return; }
    // Kế hoạch đã hoàn thành cùng phiên này: về chi tiết kế hoạch để thấy bản ghi.
    navigate(workPlansPath(data.data?.plan?.workDate ?? todayIso(), planId), { replace: true });
  };

  const locked = async (planCode: string) => {
    setLockAsk(null);
    openSnackbar({ text: `Đã chốt lịch ${planCode}. Bấm lưu để ghi phiên thả giống.`, type: "success", duration: 5000 });
    await data.reload();
  };

  const withReason = async (reason: string): Promise<boolean> => {
    if (!editing || editing === "new") return false;
    const done = reasonFor === "correct"
      ? await run(async () => { await correctSeeding(editing, draft, reason); return true; }, "Đã sửa phiên thả giống.")
      : await run(async () => { await removeSeeding(editing, reason); return true; }, "Đã xóa phiên thả giống.");
    if (!done) return false;
    setReasonFor(null);
    close();
    await data.reload();
    return true;
  };

  const askCompletion = async () => {
    const preview = await run(() => completionPreview(cycleId));
    if (preview) setCompletion(preview);
  };

  const complete = async () => {
    if (!completion) return;
    const done = await run(() => completeSeeding(cycleId, completion.cycleRowVersion), "Đã đánh dấu thả giống xong.");
    setCompletion(null);
    if (done) await data.reload();
  };

  const loaded = data.data;
  // Chân trang dính chỉ giữ nút chính; nút xóa và nút quay lại nằm cuối phiếu để không che nội dung.
  const blocked = loaded?.plan ? planProblem(loaded.plan, loaded.list.raftId) : "";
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
            // Người chốt được chỉ thấy "Chốt lịch ngay" (một nút, vừa màn 320px); người không chốt được thấy nút khóa và lời nhờ người phụ trách.
            ? loaded.plan?.allowed.canLock
              ? <Button fullWidth size="large" disabled={busy} onClick={() => setLockAsk(lockRequest(loaded.plan!))}>Chốt lịch ngay</Button>
              : <Button fullWidth size="large" disabled>{RECORD_LOCK_TEXT}</Button>
            : !blocked && <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void openForm(loaded.list, null)}>Ghi phiên thả giống</Button>
        : <Button fullWidth size="large" disabled={busy} onClick={() => navigate("/manage/work-plans")}>Chọn kế hoạch Thả giống</Button>)}
      {loaded.list.canMarkComplete && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => void askCompletion()}>Đánh dấu thả giống xong</Button>}
    </div>
  ) : undefined;

  return (
    <ManagePage title={loaded ? `Thả giống bè ${loaded.list.raftCode}` : "Thả giống"} footer={footer} onBack={editing ? close : undefined}>
      <Loadable data={loaded} error={data.error} reload={() => void data.reload()}>
        {({ list, cycle, plan }) =>
          editing ? (
            <>
              <SeedingForm list={list} lots={lots} draft={draft} editing={editing === "new" ? null : editing} busy={busy} error={error} plan={plan}
                cycleStart={cycle.startDate} onChange={(d) => { setDraft(d); setError(""); }} />
              <div className="button-stack">
                {editing !== "new" && <Button fullWidth size="large" variant="tertiary" type="danger" disabled={busy} onClick={() => setReasonFor("remove")}>Xóa phiên này</Button>}
                <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={close}>Không, quay lại</Button>
              </div>
            </>
          ) : (
            <>
              {plan && <Facts items={[
                ["Kế hoạch ngày làm", `${plan.code} · ${planStatus(plan.status).text}`],
                ["Ngày làm", date(plan.workDate)],
                ["Đội làm việc", crewNames(plan) || "Chưa có người xác nhận"],
              ]} />}
              {plan && blocked && <p className="form__hint" role="alert">{blocked}</p>}
              {plan && gate !== "open" && <p className="form__hint" role="alert">{recordGateHint(plan, gate, "ghi phiên thả giống")}</p>}
              {!plan && list.canRecord && <p className="form__hint">Phiên thả giống mới ghi từ kế hoạch ngày làm Thả giống của bè. Bấm “Chọn kế hoạch Thả giống” để mở Hôm nay.</p>}
              <Facts items={[
                ["Chu kỳ bắt đầu", date(cycle.startDate)],
                ["Đã thả giống", `${num(list.seededCount)} trên ${num(list.laneCount, "luống")}`],
                ["Chưa thả", list.notSeededLanes.length ? lanesText(list.notSeededLanes) : "Đã thả đủ các luống"],
                ["Thả giống xong", list.seedingCompletedOn ? date(list.seedingCompletedOn) : "Chưa đánh dấu"],
              ]} />
              {!list.canRecord && !cycle.closeDate && <p className="form__hint">Chưa ghi được phiên mới: chu kỳ phải đang mở trên bè đang dùng và còn luống chưa thả.</p>}
              <Section title="Các luống">
                {list.lanes.length ? (
                  <Rows>
                    {list.lanes.map((lane) => {
                      const [text, tone] = LANE_STATE[lane.state] ?? ["Khác", "neutral"];
                      return <Row key={lane.id} title={`Luống ${lane.laneNumber}`} badge={<Badge text={text} tone={tone} />} />;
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
                      <Row key={record.id} title={`${date(record.seedingDate)} · lô ${record.seedLot.code}`}
                        meta={`${lanesText(record.laneNumbers)} · ${num(record.quantity, record.seedLot.unit)}${record.recordedByName ? ` · ${record.recordedByName} ghi` : ""}`}
                        badge={record.canCorrect ? <Badge text="Sửa được" tone="neutral" /> : undefined}
                        onClick={record.canCorrect ? () => void openForm(list, record) : undefined} />
                    ))}
                  </Rows>
                ) : (
                  <Empty title="Chưa có phiên thả giống" text="Bấm Ghi phiên thả giống sau khi treo giống lên luống." />
                )}
              </Section>
            </>
          )
        }
      </Loadable>
      <ReasonSheet visible={reasonFor !== null} busy={busy} required maxLength={CULTIVATION_LIMITS.reason} danger={reasonFor === "remove"}
        title={reasonFor === "remove" ? "Xóa phiên thả giống này?" : "Lưu thay đổi của phiên?"}
        intro={reasonFor === "remove" ? "Phiên bị xóa vẫn còn trong lịch sử thao tác cùng lý do." : "Ghi lý do sửa để người khác hiểu vì sao số liệu đổi."}
        confirmText={reasonFor === "remove" ? "Xóa phiên" : "Lưu thay đổi"} onClose={() => setReasonFor(null)} onConfirm={withReason} />
      <LockPlanSheet request={lockAsk} canLock={canLockPlan(loaded?.plan)} askText={askResponsibleText(loaded?.plan)} onClose={() => setLockAsk(null)} onLocked={(code) => void locked(code)} />
      <ConfirmSheet visible={completion !== null} busy={busy} title="Đánh dấu thả giống xong?" confirmText="Đúng, đã thả xong"
        message={completion && (
          completion.notSeededLanes.length
            ? <p>Còn {lanesText(completion.notSeededLanes)} chưa thả giống. Vẫn đánh dấu thả giống xong? Chủ HTX sẽ nhận thông báo.</p>
            : <p>Đã thả giống đủ {num(completion.laneCount, "luống")}. Chủ HTX sẽ nhận thông báo.</p>
        )}
        onClose={() => setCompletion(null)} onConfirm={() => void complete()} />
    </ManagePage>
  );
}

/** Phiếu một phiên: ngày thả, lô giống, các luống, lượng giống theo đơn vị của lô và ảnh tại bè. Phiên mới từ kế hoạch thì đội chỉ xem. */
function SeedingForm({ list, lots, draft, editing, busy, error, cycleStart, plan, onChange }: {
  list: SeedingList;
  lots: SeedLotList | null;
  draft: SeedingDraft;
  editing: SeedingRecordView | null;
  busy: boolean;
  error: string;
  cycleStart: string;
  plan: WorkDayPlan | null;
  onChange: (draft: SeedingDraft) => void;
}) {
  const set = (patch: Partial<SeedingDraft>) => onChange({ ...draft, ...patch });
  // Phiên đang sửa giữ được các luống của chính nó, dù các luống đó đã có giống.
  const lanes = list.lanes.filter((l) => l.canSeed || editing?.laneNumbers.includes(l.laneNumber));
  const options = lots?.lots ?? [];
  const option = options.find((l) => l.id === draft.seedLotId);
  const unit = option?.unit ?? (editing?.seedLot.id === draft.seedLotId ? editing.seedLot.unit : null);
  const toggle = (n: number, on: boolean) =>
    set({ laneNumbers: on ? [...draft.laneNumbers.filter((x) => x !== n), n].sort((a, b) => a - b) : draft.laneNumbers.filter((x) => x !== n) });

  return (
    <div className="card form">
      {plan && !editing && <>
        <p className="form__intro">Đội làm việc theo kế hoạch {plan.code} (chỉ xem)</p>
        <p>{crewNames(plan) || "Kế hoạch chưa có người xác nhận."}</p>
      </>}
      <DateField label="1. Ngày thả giống" value={draft.seedingDate || null} onChange={(seedingDate) => set({ seedingDate })} disabled={busy} />
      {draft.seedingDate && draft.seedingDate < cycleStart && <p className="form__hint">Chu kỳ bắt đầu ngày {date(cycleStart)}.</p>}
      {options.length ? (
        <Select label="2. Lô giống đã thả" value={draft.seedLotId} onChange={(v) => set({ seedLotId: String(v) })} closeOnSelect disabled={busy}>
          {options.map((l) => (
            <Select.Option key={l.id} value={l.id}
              title={`${l.code}${l.itemName ? ` · ${l.itemName}` : ""} · ${l.supplierName}${l.boughtForThisRaft ? " · mua cho bè này" : ""}`} />
          ))}
        </Select>
      ) : (
        <p className="form__hint" role="alert">Chưa có lô giống để chọn: cần hoàn tất phiếu nhập hàng của giống trước.</p>
      )}
      {option && (
        <p className="form__hint">Lô nhập {num(option.quantityReceived, option.unit)} ngày {date(option.receivedDate)}, đã thả {num(option.quantitySeeded, option.unit)} (chỉ để tham khảo).</p>
      )}
      <p className="form__intro">3. Các luống đã treo giống của lô này</p>
      {lanes.length ? lanes.map((lane) => (
        <div key={lane.id} className="harvest-lane">
          <Checkbox className="harvest-option" value={`lane-${lane.laneNumber}`} checked={draft.laneNumbers.includes(lane.laneNumber)} disabled={busy}
            onChange={(e) => toggle(lane.laneNumber, e.target.checked)}>
            Luống {lane.laneNumber}
          </Checkbox>
        </div>
      )) : <p className="form__hint">Không còn luống nào chưa thả giống.</p>}
      <NumberInput label={`4. Lượng giống đã thả${unit ? ` (${unit})` : ""}`} decimal value={draft.quantity} disabled={busy}
        helperText="Tổng của cả phiên, không chia theo từng luống." onChange={(quantity) => set({ quantity })} />
      {!editing && <>
        <p className="form__intro">5. Ảnh tại bè (bắt buộc, từ 1 đến {SEEDING_PHOTOS} ảnh). Đã có {draft.photos.length} ảnh.</p>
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
