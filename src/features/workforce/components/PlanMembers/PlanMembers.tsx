import type { PlanMember, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { useState } from "react";
import { Button, Sheet, useSnackbar } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import FormError from "@/components/FormError/FormError";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { Section } from "@/components/Section/Section";
import { PlanInviteSheet } from "@/features/workforce/components/PlanInviteSheet/PlanInviteSheet";
import { confirmPlanMember, removePlanMember, setRequiredPeople } from "@/features/workforce/services/workDayPlanService";
import { clock } from "@/features/workforce/utils/workText";
import { canConfirmOnBehalf, dayTime, isConfirmed, isOpenPlan, memberState } from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";
import { isApiError } from "@/services/errors";
import { date, parseNumber } from "@/utils/format";
import "@/features/workforce/styles/workforce.scss";

const MAX_PEOPLE = 500;

/** Dòng phụ của một người: mời lúc nào, hạn trả lời, ai xác nhận thay và lý do. */
function memberLine(m: PlanMember) {
  if (m.state === "Invited") return [`Mời lúc ${dayTime(m.invitedAt)}`, m.deadline ? `hạn trả lời ${clock(m.deadline)}` : ""];
  if (m.state === "ConfirmedOnBehalf") return [`${m.confirmedBy ?? "Quản lý"} xác nhận thay lúc ${dayTime(m.respondedAt)}`, m.reason ? `lý do: ${m.reason}` : ""];
  return [m.respondedAt ? `Cập nhật lúc ${dayTime(m.respondedAt)}` : `Mời lúc ${dayTime(m.invitedAt)}`, m.reason ? `lý do: ${m.reason}` : ""];
}

/**
 * Người tham gia kế hoạch: trạng thái từng người, mời thêm, xác nhận thay (bắt buộc lý do), gỡ, đổi số người cần. Người trả lời
 * qua điện thoại hoặc Zalo; Chủ HTX hay Quản lý vùng xác nhận thay họ. Mọi thao tác trả về cả kế hoạch nên màn chỉ thay bản cũ.
 */
export function PlanMembers({ plan, onPlan }: { plan: WorkDayPlan; onPlan: (plan: WorkDayPlan) => void }) {
  const { openSnackbar } = useSnackbar();
  const { busy, run } = useAction();
  const [inviting, setInviting] = useState(false);
  const [confirming, setConfirming] = useState<PlanMember | null>(null);
  const [removing, setRemoving] = useState<PlanMember | null>(null);
  // MSG-LABOR-06: người đã ở nơi khác trong ngày; hỏi rồi gửi lại với moveExisting.
  const [move, setMove] = useState<{ member: PlanMember; reason: string } | null>(null);
  const [changing, setChanging] = useState(false);
  const [required, setRequired] = useState("");
  const [requiredError, setRequiredError] = useState("");
  const members = plan.members ?? [];
  const staff = plan.allowed.canStaff && isOpenPlan(plan);
  // Đã chốt người: không mời, không xác nhận thêm (409 PLAN_LOCKED); chỉ gỡ người được. Muốn thêm người thì bỏ chốt người.
  const locked = plan.status === "Locked";
  const done = (text: string) => openSnackbar({ text, type: "success", duration: 4000 });

  const confirm = async (member: PlanMember, reason: string, moveExisting: boolean) => !!(await run(async () => {
    try {
      onPlan(await confirmPlanMember(plan.id, member.id, reason, moveExisting));
      done(`Đã xác nhận thay ${member.name}.`);
    } catch (e) {
      if (moveExisting || !isApiError(e, "MSG-LABOR-06")) throw e;
      setMove({ member, reason });
    }
    return true;
  }));
  const remove = async (reason: string) => {
    const member = removing;
    if (!member) return false;
    const updated = await run(() => removePlanMember(plan.id, member.id, reason), `Đã gỡ ${member.name} khỏi kế hoạch.`);
    if (updated) onPlan(updated);
    return !!updated;
  };
  const saveRequired = async () => {
    const n = parseNumber(required);
    if (n === null || !Number.isInteger(n) || n < 1 || n > MAX_PEOPLE) { setRequiredError(`Số người cần từ 1 đến ${MAX_PEOPLE}.`); return; }
    setRequiredError("");
    const updated = await run(() => setRequiredPeople(plan, n), "Đã đổi số người cần.");
    if (!updated) return;
    onPlan(updated);
    setChanging(false);
  };

  return <Section title="Người tham gia" action={plan.allowed.canSetRequiredPeople && isOpenPlan(plan)
    ? <Button size="small" variant="secondary" disabled={busy} onClick={() => { setRequired(String(plan.requiredPeople)); setRequiredError(""); setChanging(true); }}>Đổi số người cần</Button> : undefined}>
    <p className="form__hint">Số người cần: {plan.requiredPeople}, không tính người phụ trách. Đã xác nhận {plan.staffing.confirmed}, người thuê ngoài {plan.staffing.outsiders}, đang chờ trả lời {plan.staffing.invited}.</p>
    {members.length
      ? <div className="workforce-cards">{members.map(m => <div className="card form" key={m.id}>
        <p className="block__title">{m.name}{m.code ? ` · ${m.code}` : ""}</p>
        <div><Badge {...memberState(m.state)} /></div>
        {m.phoneNumber && <p>Điện thoại: {m.phoneNumber}</p>}
        <p className="form__hint">{memberLine(m).filter(Boolean).join(" · ")}</p>
        {staff && <div className="action-row">
          {canConfirmOnBehalf(m.state) && !locked && <Button size="large" disabled={busy} onClick={() => setConfirming(m)}>Xác nhận thay</Button>}
          <Button size="large" variant="secondary" disabled={busy} onClick={() => setRemoving(m)}>{isConfirmed(m.state) ? "Gỡ khỏi kế hoạch" : "Bỏ lời mời"}</Button>
        </div>}
      </div>)}</div>
      : <p className="form__hint">Chưa mời ai vào kế hoạch này.</p>}
    {staff && !locked && <div className="button-stack"><Button fullWidth size="large" disabled={busy} onClick={() => setInviting(true)}>Mời thêm người</Button></div>}
    {staff && locked && <p className="form__hint">Đã chốt người nên không mời hay xác nhận thêm người được. Bấm “Bỏ chốt người” ở cuối trang nếu cần thêm người.</p>}
    {!plan.allowed.canStaff && isOpenPlan(plan) && <p className="form__hint">Bạn chỉ xem được người tham gia kế hoạch này.</p>}

    <PlanInviteSheet plan={plan} visible={inviting} onClose={() => setInviting(false)} onInvited={onPlan} />
    <ReasonSheet visible={confirming !== null} busy={busy} required title="Xác nhận thay"
      intro={confirming ? `${confirming.name} đã trả lời bằng cách khác (gọi điện, nhắn Zalo…). Ghi cách bạn nhận được câu trả lời.` : undefined}
      confirmText="Xác nhận thay" onClose={() => setConfirming(null)}
      onConfirm={async reason => { const m = confirming; return m ? confirm(m, reason, false) : false; }} />
    <ConfirmSheet visible={move !== null} busy={busy} title="Chuyển sang kế hoạch này?"
      message={<p>{move?.member.name} đã được phân công ở một bè hoặc kế hoạch khác ngày {date(plan.workDate)} và chưa vào ca. Chuyển người này sang {plan.raft ? `bè ${plan.raft.code}` : `vùng ${plan.zone.name}`}?</p>}
      confirmText="Đồng ý chuyển" cancelText="Không, giữ nguyên" onClose={() => { if (!busy) setMove(null); }}
      onConfirm={() => { const m = move; if (m) void confirm(m.member, m.reason, true).then(ok => { if (ok) setMove(null); }); }} />
    <ReasonSheet visible={removing !== null} busy={busy} danger title={removing && isConfirmed(removing.state) ? "Gỡ khỏi kế hoạch?" : "Bỏ lời mời?"}
      intro={removing && isConfirmed(removing.state) ? `${removing.name} sẽ mất phân công của ngày này. Người đã vào ca thì không gỡ được.` : undefined}
      confirmText={removing && isConfirmed(removing.state) ? "Gỡ khỏi kế hoạch" : "Bỏ lời mời"} onClose={() => setRemoving(null)} onConfirm={remove} />
    <Sheet visible={changing} onClose={() => { if (!busy) setChanging(false); }} autoHeight mask handler title="Đổi số người cần">
      <div className="sheet-form form workforce-sheet">
        <NumberInput label="Số người cần (không tính người phụ trách)" value={required} disabled={busy} onChange={setRequired} />
        <p className="form__hint">Tăng số người cần làm kế hoạch thiếu người trở lại; giảm xuống bằng số đã có thì kế hoạch đủ người.</p>
        <FormError text={requiredError} />
        <div className="sheet-actions">
          <Button fullWidth size="large" disabled={busy} loading={busy} onClick={() => void saveRequired()}>Lưu số người cần</Button>
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setChanging(false)}>Không, quay lại</Button>
        </div>
      </div>
    </Sheet>
  </Section>;
}
