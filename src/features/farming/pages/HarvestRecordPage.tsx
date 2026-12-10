import type { HarvestPlan, HarvestPlanLine, PlanHarvestDraft, PlanHarvestSaved } from "@/features/farming/models/HarvestPlan";
import type { PlanLockRequest } from "@/features/workforce/utils/workPlanText";
import { useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import { Button, useNavigate, useParams, useSnackbar } from "zmp-ui";

import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { Section } from "@/components/Section/Section";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { HarvestLanePicker } from "@/features/farming/components/HarvestLanePicker/HarvestLanePicker";
import {
  crewSuggestions, getHarvestPlan, HARVEST_LIMITS, PLAN_STATUS, planHarvestError, raftHarvestLanes, recordPlanHarvest,
} from "@/features/farming/services/harvestPlanService";
import { harvestLimits, lanePercentRefusal } from "@/features/farming/utils/lanePercents";
import { plannedCagesHint } from "@/features/farming/utils/plannedCages";
import { LockPlanSheet } from "@/features/workforce/components/LockPlanSheet/LockPlanSheet";
import { getWorkDayPlan } from "@/features/workforce/services/workDayPlanService";
import {
  askResponsibleText, canLockPlan, planLockRequestOf, RECORD_LOCK_TEXT, RECORD_NOT_YET_TEXT, recordGate, recordGateHint,
} from "@/features/workforce/utils/workPlanText";
import { useLoad } from "@/hooks/useLoad";
import { choosePhoto } from "@/services/zaloService";
import { errorText } from "@/utils/errorText";
import { date, num, todayIso } from "@/utils/format";
import "@/features/farming/pages/HarvestPlan.scss";

/**
 * Ghi nhận thu một bè theo kế hoạch, như bản web: chọn luống thu trong chuyến này (ít nhất một), mỗi luống "Thu hết" bật sẵn (bỏ dấu khi luống còn hàu, rồi nhập
 * "% đã thu trong chuyến này" của luống đó, bắt buộc), số lồng nguyên đã thu (bắt buộc, để trống ban đầu; lồng vơi vẫn tính là 1 lồng) và ảnh tại bè (không bắt
 * buộc). Không nhập kg ước tính. Người thu
 * lấy theo kế hoạch ngày làm của dòng; dòng của kế hoạch cũ chưa có kế hoạch ngày làm thì chọn người như trước. Sản phẩm theo chu kỳ nuôi của bè.
 * Lưu xong, Chủ HTX đi thẳng sang phiếu cân từng lồng của lô "Chờ cân"; người khác về kế hoạch.
 */
export default function HarvestRecordPage() {
  const { id = "", lineId = "" } = useParams();
  const plan = useLoad(() => getHarvestPlan(id), [id]);
  const [saved, setSaved] = useState<PlanHarvestSaved | null>(null);

  return (
    <ManagePage title="Ghi nhận thu hoạch">
      <Loadable data={plan.data} error={plan.error} reload={() => void plan.reload()}>
        {(p) => {
          const line = p.lines.find((l) => l.id === lineId);
          if (saved) return <SavedLot saved={saved} plan={p} />;
          if (!line) return <Empty icon="zi-close-circle" title="Không tìm thấy bè này trong kế hoạch" />;
          if (line.state !== "Open" || !line.canHarvest || !p.allowedActions.includes("Harvest")) {
            return (
              <Empty
                icon="zi-info-circle"
                title={line.lot ? `Bè ${line.raftCode} đã có lô ${line.lot.lotCode}` : `Bè ${line.raftCode} chưa ghi nhận thu được`}
                text={line.lot ? "Mỗi bè trong kế hoạch ghi một lô." : notReadyText(p, line)}
              />
            );
          }
          return <HarvestForm plan={p} line={line} onSaved={setSaved} />;
        }}
      </Loadable>
    </ManagePage>
  );
}

/** Vì sao dòng chưa ghi nhận thu được, theo thứ tự của bản web: kế hoạch chưa chốt, kế hoạch ngày làm chưa đủ người, còn lại là quyền hoặc dòng đã xong. */
function notReadyText(plan: HarvestPlan, line: HarvestPlanLine): string {
  if (plan.statusId === PLAN_STATUS.draft) return `${plan.code} chưa chốt. Chủ HTX chốt kế hoạch thu hoạch rồi mới ghi nhận được.`;
  if (line.workPlan && !line.workPlan.full)
    return `Kế hoạch ngày làm ${line.workPlan.code} chưa đủ người (${line.workPlan.present}/${line.workPlan.requiredPeople}). Xếp đủ người rồi ghi nhận.`;
  return "Bạn chưa có quyền thu hoạch ở vùng này, hoặc bè đã bỏ hết luống.";
}

function HarvestForm({ plan, line, onSaved }: { plan: HarvestPlan; line: HarvestPlanLine; onSaved: (saved: PlanHarvestSaved) => void }) {
  const [draft, setDraft] = useState<PlanHarvestDraft>({ lanes: [], finished: [], percents: {}, cageCount: "", crew: [], photos: [] });
  // Số lồng dự kiến của kế hoạch chỉ là gợi ý (có thể lẻ), làm tròn khi hiện và không bao giờ điền sẵn vào ô.
  const hint = plannedCagesHint(line.expectedCageCount);
  const [error, setError] = useState("");
  // Máy chủ từ chối phần trăm của một luống: hiện ngay dưới các ô phần trăm.
  const [percentError, setPercentError] = useState("");
  const [busy, setBusy] = useState(false);
  const lanes = useLoad(() => raftHarvestLanes(line.raftId), [line.raftId]);
  // Dòng có kế hoạch ngày làm thì người thu lấy theo kế hoạch đó, không cần gợi ý người.
  const workPlan = line.workPlan ?? null;
  const crew = useLoad(() => (workPlan ? Promise.resolve(null) : crewSuggestions(line.raftId, todayIso())), [line.raftId, workPlan]);
  const planned = line.lanes.filter((l) => l.state === "Planned").map((l) => l.laneNumber);
  // Kế hoạch ngày làm đầy đủ (có `allowed`, ngày làm) để biết đã chốt người chưa. Không tải được thì không khóa nút: máy chủ vẫn từ chối nếu chưa chốt.
  const workDayPlan = useLoad(() => (workPlan ? getWorkDayPlan(workPlan.id).catch(() => null) : Promise.resolve(null)), [workPlan?.id]);
  const wdp = workDayPlan.data;
  const gate = wdp ? recordGate(wdp, todayIso()) : "open";
  const canLock = canLockPlan(wdp);
  // Người phụ trách để nhờ chốt người: bản đầy đủ nếu tải được, không thì tên trên dòng kế hoạch.
  const askText = wdp ? askResponsibleText(wdp) : `Nhờ người phụ trách${workPlan?.responsible ? ` ${workPlan.responsible.name}` : ""} chốt người.`;
  // Máy chủ từ chối PLAN_NOT_LOCKED, hoặc người dùng chọn chốt ngay; phiếu đang nhập được giữ nguyên.
  const [lockAsk, setLockAsk] = useState<PlanLockRequest | null>(null);
  const { openSnackbar } = useSnackbar();

  // Người được phân công làm ở bè hôm nay được chọn sẵn; bỏ chọn ai không đi thu.
  useEffect(() => {
    const people = crew.data?.employees;
    if (people) setDraft((d) => (d.crew.length ? d : { ...d, crew: people.map((e) => e.id) }));
  }, [crew.data]);

  const change = (patch: Partial<PlanHarvestDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setError("");
    setPercentError("");
  };

  // Không khóa nút khi đang chọn ảnh: người dùng đóng bộ chọn thì SDK không báo gì.
  const addPhoto = async () => {
    try {
      const photo = await choosePhoto();
      if (photo) change({ photos: [...draft.photos, photo] });
    } catch (err) {
      setError(errorText(err));
    }
  };

  const save = async () => {
    const problem = planHarvestError(draft, harvestLimits(lanes.data?.lanes ?? []));
    if (problem) return setError(problem);
    setBusy(true);
    setError("");
    setPercentError("");
    try {
      onSaved(await recordPlanHarvest(line, draft));
    } catch (err) {
      const request = planLockRequestOf(err);
      const percent = lanePercentRefusal(err);
      if (request) setLockAsk(request);
      else if (percent) setPercentError(percent);
      else setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const locked = async (planCode: string) => {
    setLockAsk(null);
    openSnackbar({ text: `Đã chốt người ${planCode}. Bấm lưu để ghi lô thu hoạch.`, type: "success", duration: 5000 });
    await workDayPlan.reload();
  };

  const early = line.expectedHarvestDate && line.expectedHarvestDate > todayIso() ? line.expectedHarvestDate : null;

  return (
    <>
      <Facts
        items={[
          ["Kế hoạch", plan.code],
          ["Bè", `${line.raftCode} · vùng ${line.zone.code}`],
          ["Luống trong kế hoạch", planned.length ? planned.join(", ") : null],
          ["Sản phẩm", line.expectedProduct?.name ?? null],
          ["Dự kiến", hint !== null ? `khoảng ${num(hint, "lồng")}` : null],
        ]}
      />
      {early && <p className="form__hint">Hàu của bè dự kiến đủ ngày thu từ {date(early)}. Thu sớm hơn vẫn ghi được, hãy kiểm tra hàu trước.</p>}

      <Section step={1} title="Luống thu">
        <Loadable data={lanes.data} error={lanes.error} reload={() => void lanes.reload()}>
          {(raft) => (
            <div className="card form">
              <HarvestLanePicker lanes={raft.lanes} line={line} value={draft} disabled={busy} percentError={percentError} onChange={(choice) => change(choice)} />
            </div>
          )}
        </Loadable>
      </Section>

      <Section step={2} title="Số lượng">
        <div className="card form">
          <NumberInput label="Số lồng đã thu (bắt buộc)" value={draft.cageCount} disabled={busy} onChange={(v) => change({ cageCount: v })}
            helperText={`Đếm số lồng nguyên; lồng vơi vẫn tính là 1 lồng.${hint !== null ? ` Kế hoạch dự kiến khoảng ${num(hint)} lồng.` : ""} Số kg thật nhập ở bước cân từng lồng.`} />
        </div>
      </Section>

      <Section step={3} title="Người thu">
        {workPlan ? (
          <p className="form__hint">
            Lấy theo kế hoạch ngày làm {workPlan.code}: {workPlan.present}/{workPlan.requiredPeople} người{workPlan.responsible ? `, phụ trách ${workPlan.responsible.name}` : ""}.
          </p>
        ) : (
        <Loadable data={crew.data} error={crew.error} reload={() => void crew.reload()}>
          {(c) =>
            !c || c.employees.length === 0 ? (
              <p className="form__hint">Hôm nay chưa có ai được phân công ở bè này. Bỏ trống cũng ghi được.</p>
            ) : (
              <div className="card form">
                <p className="form__hint">Người được phân công làm ở bè hôm nay. Bỏ chọn ai không đi thu.</p>
                <div className="crew-list">
                  {c.employees.map((e) => (
                    <label key={e.id} className="crew-choice">
                      <input type="checkbox" checked={draft.crew.includes(e.id)} disabled={busy}
                        onChange={(event) => change({ crew: event.target.checked ? [...draft.crew, e.id] : draft.crew.filter((x) => x !== e.id) })} />
                      <span>{e.name}{e.code ? ` · ${e.code}` : ""}</span>
                    </label>
                  ))}
                </div>
              </div>
            )
          }
        </Loadable>
        )}
      </Section>

      <Section step={4} title="Ảnh tại bè (không bắt buộc)">
        <div className="card form">
          <p className="form__hint">Tối đa {HARVEST_LIMITS.photos} ảnh. Đã có {num(draft.photos.length, "ảnh")}.</p>
          <div className="harvest-photos">
            {draft.photos.map((photo, i) => (
              <NewPhoto key={`photo-${i}`} photo={photo} disabled={busy} onRemove={() => change({ photos: draft.photos.filter((_, j) => j !== i) })} />
            ))}
          </div>
          {draft.photos.length < HARVEST_LIMITS.photos && (
            <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => void addPhoto()}>
              Chụp hoặc chọn ảnh
            </Button>
          )}
        </div>
      </Section>

      <div className="form block">
        {draft.lanes.length > 0 && (
          <p className="form__hint" role="status">
            Ghi nhận {draft.cageCount.trim() ? `${draft.cageCount.trim()} lồng` : "lô"} từ luống {draft.lanes.join(", ")}
            {draft.finished.length ? `; thu hết luống ${draft.lanes.filter((n) => draft.finished.includes(n)).join(", ")}` : ""}.
          </p>
        )}
        <FormError text={error} />
        {wdp && gate !== "open" && <p className="form__hint" role="alert">{recordGateHint(wdp, gate, "lưu lô thu hoạch")}</p>}
        {/* Người chốt được chỉ thấy "Chốt người ngay" (một nút, vừa màn 320px); người không chốt được thấy nút khóa và lời nhờ người phụ trách. */}
        {wdp && gate === "needsLock" && wdp.allowed.canLock ? (
          <Button fullWidth size="large" disabled={busy}
            onClick={() => setLockAsk({ planId: wdp.id, planCode: wdp.code, sentence: recordGateHint(wdp, "needsLock", "lưu lô thu hoạch") })}>
            Chốt người ngay
          </Button>
        ) : (
          <Button fullWidth size="large" loading={busy} disabled={busy || gate !== "open"} onClick={() => void save()}>
            {gate === "needsLock" ? RECORD_LOCK_TEXT : gate === "notYet" ? RECORD_NOT_YET_TEXT : "Lưu lô thu hoạch"}
          </Button>
        )}
      </div>
      <LockPlanSheet request={lockAsk} canLock={canLock} askText={askText} onClose={() => setLockAsk(null)} onLocked={(code) => void locked(code)} />
    </>
  );
}

/** Ảnh vừa chụp: link tạm để xem trước, xóa khi bỏ ảnh hoặc rời màn. */
function NewPhoto({ photo, disabled, onRemove }: { photo: Blob; disabled: boolean; onRemove: () => void }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(photo);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  if (!src) return null;
  return (
    <div className="harvest-photo-tile">
      <img className="harvest-photo" src={src} alt="Ảnh tại bè" />
      <Button variant="tertiary" type="danger" disabled={disabled} onClick={onRemove}>
        Bỏ ảnh
      </Button>
    </div>
  );
}

/** Lô vừa ghi: Chủ HTX đi thẳng sang cân từng lồng (phiếu cân chỉ Chủ HTX xem), hoặc quay lại kế hoạch để thu bè khác. */
function SavedLot({ saved, plan }: { saved: PlanHarvestSaved; plan: HarvestPlan }) {
  const navigate = useNavigate();
  const owner = !!useAtomValue(permissionsAtom)?.isCooperativeOwner;
  return (
    <div className="form">
      <Empty
        icon="zi-check-circle"
        title={`Đã ghi lô ${saved.lot.lotCode}`}
        text={`${num(saved.lot.cageCount, "lồng")}. ${owner ? "Lô đang chờ cân: cân từng lồng ở cảng rồi bấm Hoàn tất." : "Lô đang chờ Chủ HTX cân ở cảng."}`}
      />
      {owner && (
        <Button fullWidth size="large" onClick={() => navigate(`/manage/weighings/${saved.lot.id}`, { replace: true })}>
          Cân lô này ngay
        </Button>
      )}
      {/* Lùi về màn kế hoạch đã mở trước đó; màn đó tải lại nên thấy ngay bè vừa thu. */}
      <Button fullWidth size="large" variant={owner ? "secondary" : undefined} onClick={() => navigate(-1)}>
        Về kế hoạch {plan.code}
      </Button>
    </div>
  );
}
