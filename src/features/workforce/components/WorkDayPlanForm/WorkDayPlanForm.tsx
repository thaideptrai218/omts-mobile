import type { PurchaseRequest } from "@/features/sales/models/PurchaseRequest";
import type { NurseryAction, PlanKind, PlanSeedingOptions, PlanSeedingRaft, WorkDayPlan, WorkDayPlanPlace } from "@/features/workforce/models/WorkDayPlan";
import { useAtomValue } from "jotai";
import { useEffect, useRef, useState } from "react";
import { Button, Input, Select } from "zmp-ui";
import { Chips } from "@/components/Chips/Chips";
import DateField from "@/components/DateField/DateField";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { Section } from "@/components/Section/Section";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { listRafts, USAGE, zoneLookup } from "@/features/farming/services/farmService";
import RecordRequestSheet from "@/features/sales/components/RecordRequestSheet/RecordRequestSheet";
import { lastHarvestDay, listPurchaseRequests } from "@/features/sales/services/salesService";
import NativePicker from "@/features/workforce/components/NativePicker/NativePicker";
import {
  createWorkDayPlan, planNursingBatches, planOtherJobOptions, planResponsibles, planSeedingOptions, planSeedLotOptions, planWorkShifts, updateWorkDayPlan,
} from "@/features/workforce/services/workDayPlanService";
import {
  batchesForRaft, endsNextDay, expectedQuantityOf, invalidPlanField, KIND_TEXT, nextDay, NURSERY_ACTION_HINT, NURSERY_ACTION_TEXT, nursingBatchText, OTHER_JOB_HINT,
  planFormErrorText, quantityDraft, raftBlock, seedingBatchText, seedLotText, shiftFits, shiftHint, shiftText, sourceRefusalOf,
} from "@/features/workforce/utils/workPlanText";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { date, num, parseNumber, toLocalInput, todayIso } from "@/utils/format";
import { newOperationId } from "@/utils/operationId";
import "@/features/workforce/styles/workforce.scss";

const MAX_PEOPLE = 500;
/** "2026-11-30" + "07:00" thành thời điểm theo giờ HTX; trống thì không gửi. */
const at = (day: string, time: string) => (time ? `${day}T${time}:00+07:00` : null);
/** Ngày làm thu hoạch không được sau ngày này: ngày nhận đang áp dụng, và ngày của điều chỉnh đang chờ thương lái trả lời. */
const pickupOf = (request: PurchaseRequest) => lastHarvestDay(request);
/** Việc ươm lập kế hoạch được; Hoàn tất ươm ghi thẳng ở đợt ươm nên không lập kế hoạch mới. */
const ACTIONS: [NurseryAction, string][] = [["Start", NURSERY_ACTION_TEXT.Start], ["Care", NURSERY_ACTION_TEXT.Care]];

/**
 * Tạo kế hoạch ngày làm (LABOR-17): Thả giống (một bè), Ươm giống (một vùng), Việc khác (một loại công việc trong danh mục, ở một vùng, có thể
 * chọn một bè; như web), hoặc Thu hoạch cho một yêu cầu mua (quyết định 29/11/2026, chỉ Chủ HTX). Chọn Thu hoạch thì có thêm ô "Yêu cầu thu": các yêu cầu chờ HTX phản hồi hoặc chờ thương lái trả lời mà chưa có kế hoạch, hoặc thêm đơn mới cho khách
 * ngoài app; đủ người rồi Chủ HTX mới nhận đơn. Mở từ một yêu cầu mua (`initialRequestId`) thì kế hoạch chỉ dành cho đúng yêu cầu đó: không đổi loại việc,
 * không chọn yêu cầu khác, không thêm đơn mới. Số người cần là bắt buộc và không tính người phụ trách; mời và xác nhận người ở màn chi tiết.
 *
 * Ca làm việc (như web, không bắt buộc, mọi loại việc): chỉ hiện ca đang dùng áp dụng cho vùng đã chọn; chọn ca thì giờ bắt đầu và giờ xong lấy
 * theo ca, vẫn sửa được. Ca qua đêm thì giờ xong không sau giờ bắt đầu được gửi là ngày hôm sau. Đổi vùng mà ca không áp dụng cho vùng mới thì
 * bỏ ca. Người không đọc được danh sách ca vẫn tạo kế hoạch được, chỉ không có ô ca.
 *
 * Nguồn giống (như web): Thả giống chọn bè rồi đợt ươm đã xong còn giống của vùng và số mảnh dự kiến (không quá phần còn lại sau các kế
 * hoạch khác); bè đang nuôi một loại hàu chỉ nhận đợt ươm cùng loại. Ươm giống chọn việc trước: Bắt đầu mẻ ươm mới lấy từ một lô giống
 * trong kho kèm số lượng dự kiến, Chăm sóc hoặc Hoàn tất chọn một đợt ươm đang chạy của vùng.
 *
 * Truyền `plan` là sửa kế hoạch đó (như web): loại việc và việc ươm không đổi. Kế hoạch Thu hoạch đi theo kế hoạch thu hoạch nên chỉ sửa giờ xong,
 * người phụ trách, số người và ghi chú; kế hoạch đang làm thì ngày và nơi làm không đổi. Bè, đợt ươm, lô giống đang chọn của kế hoạch luôn giữ được.
 */
export default function WorkDayPlanForm({ day: initialDay, plan, initialKind, initialRequestId, initialPlace, initialSeedLotId, onSaved }: {
  day: string; plan?: WorkDayPlan; initialKind?: PlanKind; initialRequestId?: string | null; initialPlace?: WorkDayPlanPlace;
  initialSeedLotId?: string | null; onSaved: (plan: WorkDayPlan) => void;
}) {
  const can = useBusinessPermission();
  const owner = !!useAtomValue(permissionsAtom)?.isCooperativeOwner;
  const kinds: [PlanKind, string][] = [
    ["Seeding", "Thả giống"], ["Nursery", "Ươm giống"], ...(owner ? [["Harvest", "Thu hoạch"] as [PlanKind, string]] : []), ["Other", "Việc khác"],
  ];
  const [kind, setKind] = useState<PlanKind>(plan ? plan.kind : initialKind === "Harvest" ? (owner ? "Harvest" : "Seeding") : initialKind ?? "Seeding");
  const fixedRequest = !plan && owner && initialKind === "Harvest" && !!initialRequestId;
  const [requestId, setRequestId] = useState(initialRequestId ?? "");
  const [recording, setRecording] = useState(false);
  const [day, setDay] = useState(plan ? plan.workDate : initialDay < todayIso() ? todayIso() : initialDay);
  const [start, setStart] = useState(plan?.startsAt ? toLocalInput(plan.startsAt).slice(11, 16) : "");
  const [end, setEnd] = useState(plan?.expectedEndAt ? toLocalInput(plan.expectedEndAt).slice(11, 16) : "");
  const [zone, setZone] = useState(plan?.zone.id ?? initialPlace?.zoneId ?? "");
  const [raft, setRaft] = useState(plan?.raft?.id ?? "");
  const [action, setAction] = useState<NurseryAction>(plan ? plan.nurseryAction ?? (plan.nurseryBatch ? "Care" : "Start") : initialPlace?.nurseryAction ?? "Start");
  // Thả giống: đợt ươm nguồn; Ươm Bắt đầu: lô giống; Ươm Chăm sóc, Hoàn tất: đợt ươm đang chạy. Số lượng dùng chung cho hai nguồn.
  const [source, setSource] = useState(plan ? plan.sourceNurseryBatch?.id ?? "" : initialKind === "Seeding" ? initialPlace?.nurseryBatchId ?? "" : "");
  const [lot, setLot] = useState(plan?.sourceSeedLot?.id ?? "");
  const [preferredLot, setPreferredLot] = useState(plan ? null : initialSeedLotId);
  const [batch, setBatch] = useState(plan ? plan.nurseryBatch?.id ?? "" : initialKind === "Nursery" ? initialPlace?.nurseryBatchId ?? "" : "");
  const [quantity, setQuantity] = useState(plan?.expectedQuantity == null ? "" : num(plan.expectedQuantity));
  // Việc khác: loại công việc. Ca làm việc: "" là không chọn ca.
  const [job, setJob] = useState(plan?.jobType?.id ?? "");
  const [shift, setShift] = useState(plan?.workShift?.id ?? "");
  const [responsible, setResponsible] = useState(plan?.responsible.id ?? "");
  const [people, setPeople] = useState(plan ? String(plan.requiredPeople) : "");
  const [note, setNote] = useState(plan?.note ?? "");
  const [operationId] = useState(newOperationId);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const harvest = kind === "Harvest";
  const seeding = kind === "Seeding";
  const nursery = kind === "Nursery";
  const other = kind === "Other";
  const starting = nursery && action === "Start";
  const caring = nursery && action !== "Start";
  // Sửa: kế hoạch Thu hoạch đi theo kế hoạch thu hoạch; kế hoạch đang làm giữ ngày và nơi làm vì người làm đã vào ca ở đó.
  const fixedDay = !!plan && (harvest || plan.status === "InProgress");
  const fixedSource = !!plan && harvest;
  // Kế hoạch cũ chưa có nguồn giống được giữ nguyên như vậy.
  const legacySource = !!plan && (seeding ? !plan.sourceNurseryBatch : starting && !plan.sourceSeedLot) && !source && !lot && !quantity.trim();
  const zones = useLoad(async () => (await zoneLookup()).filter(z => z.id === plan?.zone.id || can("WORK_ASSIGNMENTS", plan ? "Edit" : "Create", z.id)), []);
  // Bè đang dùng của vùng: bắt buộc với Thu hoạch, không bắt buộc với Việc khác.
  const rafts = useLoad(() => (zone && (harvest && !plan || other) ? listRafts(zone, USAGE.inUse) : Promise.resolve([])), [zone, harvest, other]);
  const jobs = useLoad(() => (other ? planOtherJobOptions() : Promise.resolve([])), [other]);
  const shifts = useLoad(planWorkShifts, []);
  const seedOptions = useLoad<PlanSeedingOptions | null>(() => (zone && seeding ? planSeedingOptions(zone, day, plan?.id) : Promise.resolve(null)), [zone, seeding, day]);
  const lots = useLoad(() => (zone && starting ? planSeedLotOptions(zone, plan?.id) : Promise.resolve([])), [zone, starting]);
  const nursing = useLoad(() => (zone && caring ? planNursingBatches(zone) : Promise.resolve([])), [zone, caring]);
  const leads = useLoad(() => (zone ? planResponsibles(zone) : Promise.resolve([])), [zone]);
  // Yêu cầu còn thu được: chờ HTX phản hồi hoặc chờ thương lái trả lời điều chỉnh, chưa có kế hoạch thu hoạch.
  const requests = useLoad(async () => {
    if (!harvest || plan) return [];
    const [waiting, answering] = await Promise.all([listPurchaseRequests("awaitingResponse"), listPurchaseRequests("awaitingTraderAgreement")]);
    return [...waiting.items, ...answering.items].filter(r => !r.workPlan);
  }, [harvest]);
  const chosen = requests.data?.find(r => r.id === requestId) ?? null;
  useEffect(() => { if (!zone && zones.data?.length) setZone(zones.data[0].id); }, [zone, zones.data]);
  useEffect(() => {
    if (!starting || !zone || !preferredLot || !lots.data) return;
    const available = lots.data.find(l => l.id === preferredLot && l.available > 0);
    if (available) {
      setLot(available.id);
      setQuantity(quantityDraft(available.available));
      setPreferredLot(null);
    }
  }, [starting, zone, preferredLot, lots.data]);
  // Mặc định người phụ trách là chính mình (người gọi); Quản lý vùng chỉ chọn được mình.
  useEffect(() => { if (leads.data?.length && responsible !== plan?.responsible.id && !leads.data.some(l => l.accountId === responsible)) setResponsible((leads.data.find(l => l.isCaller) ?? leads.data[0]).accountId); }, [leads.data, responsible, plan]);
  // Chọn yêu cầu thì ngày làm lấy ngày nhận hàng của yêu cầu, nếu ngày đang chọn sau ngày đó.
  useEffect(() => { if (chosen && day > pickupOf(chosen)) setDay(pickupOf(chosen) < todayIso() ? todayIso() : pickupOf(chosen)); }, [chosen, day]);

  // Thả giống: bè và đợt ươm nguồn đọc từ lựa chọn của vùng.
  const options = seeding ? seedOptions.data : null;
  const raftList = options?.rafts ?? [];
  const chosenRaft = raftList.find(r => r.id === raft);
  const allBatches = options?.batches ?? [];
  const chosenBatch = allBatches.find(b => b.id === source);
  const ownBatch = plan?.sourceNurseryBatch ?? null;
  const ownLot = plan?.sourceSeedLot ?? null;
  /** Bè của chính kế hoạch đang sửa luôn giữ được; bè khác thì theo điều kiện thả giống. */
  const blockOf = (item: PlanSeedingRaft, kindId?: string | null) => (item.id === plan?.raft?.id ? undefined : raftBlock(item, kindId));
  const fitBatches = batchesForRaft(allBatches, chosenRaft);
  const freeBatches = fitBatches.filter(b => b.available > 0);
  // Giống còn nhưng các kế hoạch khác đang giữ hết: hiện để người dùng biết, không chọn được.
  const heldBatches = fitBatches.filter(b => b.available <= 0 && b.reservedByPlans > 0);
  const noSeed = !!options && !options.hasSeedLots;
  // Ươm Bắt đầu: lô giống còn tồn kho.
  const lotList = starting ? lots.data ?? [] : [];
  const chosenLot = lotList.find(l => l.id === lot);
  const freeLots = lotList.filter(l => l.available > 0);
  const heldLots = lotList.filter(l => l.available <= 0 && l.reservedByPlans > 0);

  // Ca đang dùng áp dụng cho vùng đã chọn; ca đã chọn mà không còn hợp vùng thì không gửi.
  const fitShifts = (shifts.data ?? []).filter(s => shiftFits(s, zone) || s.id === plan?.workShift?.id && zone === plan.zone.id);
  const chosenShift = fitShifts.find(s => s.id === shift) ?? null;
  const overnight = endsNextDay(start, end, chosenShift);

  const resetPlace = () => { setRaft(""); setSource(""); setLot(""); setBatch(""); setQuantity(""); };
  const pickZone = (id: string) => {
    setZone(id); resetPlace(); setResponsible(plan && id === plan.zone.id ? plan.responsible.id : "");
    const kept = shifts.data?.find(s => s.id === shift);
    if (kept && !shiftFits(kept, id)) setShift("");
  };
  // Chọn ca thì điền giờ bắt đầu và giờ xong của ca; bỏ ca thì giữ giờ đang có.
  const pickShift = (id: string) => {
    const next = fitShifts.find(s => s.id === id);
    setShift(id);
    if (next) { setStart(next.start.slice(0, 5)); setEnd(next.end.slice(0, 5)); }
  };
  // Chọn bè bỏ đợt ươm khác loại hàu với chu kỳ của bè; chọn đợt ươm điền sẵn số còn lại và bỏ bè đang nuôi loại hàu khác.
  const pickRaft = (id: string) => {
    const next = raftList.find(r => r.id === id);
    setRaft(id);
    if (chosenBatch && next && !batchesForRaft([chosenBatch], next).length) { setSource(""); setQuantity(""); }
  };
  const pickBatch = (id: string) => {
    const next = allBatches.find(b => b.id === id);
    setSource(id);
    setQuantity(next ? quantityDraft(next.available) : "");
    if (chosenRaft && blockOf(chosenRaft, next?.kindProductId)) setRaft("");
  };
  const pickLot = (id: string) => {
    const next = lotList.find(l => l.id === id);
    setLot(id);
    setPreferredLot(null);
    setQuantity(next ? quantityDraft(next.available) : "");
  };

  /** Điều còn thiếu ở nơi làm và nguồn giống, theo thứ tự các ô trên màn; null khi đủ. */
  const placeProblem = (): string | null => {
    if (!zone) return nursery ? "Chọn vùng ươm giống." : other ? "Chọn vùng làm việc." : "Chọn vùng và bè làm việc.";
    if (fixedSource) return null;
    if (harvest) return raft ? null : "Chọn bè thu hoạch.";
    if (other) return null;
    if (caring) return batch ? null : "Chọn đợt ươm đang chạy.";
    if (seeding) {
      if (noSeed && !legacySource && !source) return "Vùng chưa có giống để thả: cần một đợt ươm đã xong còn giống trong vùng.";
      if (!raft) return "Chọn bè thả giống.";
      if (legacySource) return null;
      if (chosenRaft && !chosenRaft.canSeed && chosenRaft.id !== plan?.raft?.id) return chosenRaft.reason ?? `Bè ${chosenRaft.code} chưa thả giống được. Chọn bè khác.`;
      if (!source) return "Chọn đợt ươm nguồn.";
      if (chosenRaft && blockOf(chosenRaft, chosenBatch?.kindProductId)) {
        return `Bè ${chosenRaft.code} đang nuôi ${chosenRaft.cycleProductName ?? "loại hàu khác"}. Chọn đợt ươm cùng loại hàu.`;
      }
    } else if (legacySource) return null;
    else if (!lot) return lots.data && !lots.data.length ? "Không có lô giống còn tồn kho để bắt đầu ươm." : "Chọn lô giống nguồn.";
    const count = expectedQuantityOf(quantity);
    if (count === null) return "Số lượng dự kiến phải lớn hơn 0 và tối đa 2 chữ số thập phân.";
    if (seeding && chosenBatch && count > chosenBatch.available) return `Số lượng dự kiến tối đa ${num(chosenBatch.available, "mảnh")} (số còn lại của đợt ${chosenBatch.code}).`;
    if (starting && chosenLot && count > chosenLot.available) {
      return `Số lượng dự kiến tối đa ${num(chosenLot.available, chosenLot.unit)} (số còn lại của lô ${chosenLot.code}, đã trừ các kế hoạch ươm khác đang mở).`;
    }
    return null;
  };

  const save = async () => {
    if (lock.current) return;
    const count = parseNumber(people);
    if (harvest && !plan && !chosen) { setError(fixedRequest ? "Yêu cầu mua này không lập kế hoạch được nữa: đã có kế hoạch thu hoạch hoặc không còn chờ phản hồi." : "Chọn yêu cầu thu, hoặc thêm đơn mới."); return; }
    if (other && !job) { setError(jobs.data && !jobs.data.length ? "Chưa có loại công việc nào dùng được cho Việc khác." : "Chọn loại công việc."); return; }
    const place = placeProblem();
    if (place) { setError(place); return; }
    if (day < todayIso() && day !== plan?.workDate) { setError("Ngày làm việc phải từ hôm nay trở đi."); return; }
    if (chosen && day > pickupOf(chosen)) { setError(`Ngày thu hoạch không được sau ngày nhận hàng ${date(pickupOf(chosen))}.`); return; }
    if (count === null || !Number.isInteger(count) || count < 1 || count > MAX_PEOPLE) { setError(`Số người cần từ 1 đến ${MAX_PEOPLE}, không tính người phụ trách.`); return; }
    if (end && !start) { setError("Nhập giờ bắt đầu trước khi nhập giờ dự kiến xong."); return; }
    if (end && end <= start && !overnight) { setError("Giờ dự kiến xong phải sau giờ bắt đầu."); return; }
    lock.current = true; setBusy(true); setError("");
    try {
      const body = {
        kind, workDate: day, startsAt: at(day, start), expectedEndAt: at(overnight ? nextDay(day) : day, end),
        zoneId: zone, raftId: nursery ? null : raft || null,
        jobTypeId: other ? job : null, workShiftId: chosenShift?.id ?? null,
        nurseryAction: nursery ? action : null, nurseryBatchId: caring ? batch : null,
        sourceNurseryBatchId: seeding ? source || null : null, sourceSeedLotId: starting ? lot || null : null,
        expectedQuantity: seeding || starting ? expectedQuantityOf(quantity) : null,
        responsibleAccountId: responsible || null, requiredPeople: count, note: note.trim() || null,
      };
      onSaved(plan ? await updateWorkDayPlan(plan.id, { ...body, rowVersion: plan.rowVersion })
        : await createWorkDayPlan({ ...body, purchaseRequestId: harvest ? requestId : null, clientOperationId: operationId }));
    } catch (e) {
      setError(planFormErrorText(e));
      // Số còn lại hoặc bè đã đổi trên máy chủ: tải lại lựa chọn để người dùng thấy số mới.
      if (sourceRefusalOf(e)) { if (seeding) void seedOptions.reload(); if (starting) void lots.reload(); }
      // Loại công việc, ca hoặc bè vừa ngừng dùng: tải lại danh sách của ô đó.
      const field = invalidPlanField(e);
      if (field === "Job type") void jobs.reload();
      if (field === "Work shift") void shifts.reload();
      if (field === "Raft" && (harvest || other)) void rafts.reload();
    } finally { lock.current = false; setBusy(false); }
  };

  const sourceStep = seeding || starting;
  return <div>
    <h3 className="block__title">{plan ? `Sửa kế hoạch ${plan.code}` : "Tạo kế hoạch ngày làm"}</h3>
    <Section step={1} title="Loại việc và ngày"><div className="card form">
      {plan
        ? <p className="form__hint">{KIND_TEXT[plan.kind]}{nursery ? ` · ${NURSERY_ACTION_TEXT[action]}` : ""}. Loại kế hoạch không đổi sau khi tạo; muốn đổi thì hủy kế hoạch và tạo kế hoạch mới.
          {harvest ? ` Ngày, giờ bắt đầu và bè ${plan.raft?.code ?? ""} đi theo kế hoạch thu hoạch; ở đây chỉ sửa giờ xong, người phụ trách, số người và ghi chú.`
            : fixedDay ? ` Kế hoạch đang làm nên ngày và nơi làm${plan.raft ? ` (bè ${plan.raft.code})` : ""} giữ nguyên.` : ""}</p>
        : fixedRequest
        ? <Loadable data={requests.data} error={requests.error} reload={() => void requests.reload()}>{() => chosen
          ? <p className="form__hint">Thu hoạch cho {chosen.code} của {chosen.customer.name}: thu {num(chosen.agreedCages, "lồng")} {chosen.productName}, giao ngày {date(pickupOf(chosen))}. Đủ người thì nhận đơn được.</p>
          : <p className="form__hint">Yêu cầu mua này không lập kế hoạch được nữa: đã có kế hoạch thu hoạch hoặc không còn chờ phản hồi.</p>}</Loadable>
        : <Chips options={kinds} value={kind} onChange={value => { setKind(value); resetPlace(); setJob(""); }} />}
      {nursery && !plan && <>
        <p className="plan-form__label">Công việc ươm</p>
        <Chips options={ACTIONS} value={action} onChange={value => { setAction(value); setLot(""); setBatch(""); setQuantity(""); }} />
        <p className="form__hint">{NURSERY_ACTION_HINT[action]}</p>
      </>}
      {other && <>
        <Loadable data={jobs.data} error={jobs.error} reload={() => void jobs.reload()}>{items => items.length
          ? <Select label="Loại công việc (bắt buộc)" placeholder="Chọn loại công việc" value={job} disabled={busy} closeOnSelect onChange={v => setJob(String(v))}>
            {[...(plan?.jobType && !items.some(j => j.id === plan.jobType?.id) ? [plan.jobType] : []), ...items].map(j => <Select.Option key={j.id} value={j.id} title={j.name} />)}
          </Select>
          : <p className="form__hint" role="alert">Chưa có loại công việc nào dùng được cho Việc khác (ngoài Thu hoạch, Ươm giống, Thả giống). Chủ HTX thêm loại công việc trước.</p>}</Loadable>
        <p className="form__hint">{OTHER_JOB_HINT}</p>
      </>}
      {harvest && !plan && !fixedRequest && <>
        <Loadable data={requests.data} error={requests.error} reload={() => void requests.reload()}>{items => items.length
          ? <Select label="Yêu cầu thu (bắt buộc)" placeholder="Chọn yêu cầu mua" value={requestId} disabled={busy} closeOnSelect onChange={v => setRequestId(String(v))}>
            {items.map(r => <Select.Option key={r.id} value={r.id}
              title={`${r.customer.name} · ${num(r.agreedCages, "lồng")} ${r.productName} · nhận ${date(pickupOf(r))}`} />)}
          </Select>
          : <p className="form__hint">Không có yêu cầu mua nào đang chờ mà chưa có kế hoạch.</p>}</Loadable>
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setRecording(true)}>Thêm đơn mới (khách ngoài app)</Button>
        {chosen && <p className="form__hint">{chosen.code}: thu {num(chosen.agreedCages, "lồng")}, giao ngày {date(pickupOf(chosen))}. Đủ người thì nhận đơn được.</p>}
      </>}
      <DateField label="Ngày làm việc (bắt buộc)" value={day} disabled={busy || fixedDay} onChange={setDay} />
      <Loadable data={shifts.data} error={shifts.error} reload={() => void shifts.reload()}>{() => fitShifts.length > 0 && <>
        <Select label="Ca làm việc (không bắt buộc)" value={chosenShift?.id ?? ""} disabled={busy || fixedSource} closeOnSelect onChange={v => pickShift(String(v))}>
          <Select.Option value="" title="Không chọn ca" />
          {fitShifts.map(s => <Select.Option key={s.id} value={s.id} title={shiftText(s)} />)}
        </Select>
        {chosenShift && <p className="form__hint">{shiftHint(chosenShift)}</p>}
      </>}</Loadable>
      <NativePicker label="Giờ bắt đầu (không bắt buộc)" type="time" value={start} disabled={busy || fixedSource} onChange={setStart} />
      <NativePicker label="Giờ dự kiến xong (không bắt buộc)" type="time" value={end} disabled={busy} onChange={setEnd}
        hint={overnight ? `Xong vào ngày hôm sau, ${date(nextDay(day))} (ca qua đêm).` : undefined} />
    </div></Section>
    {!fixedDay && <Section step={2} title="Nơi làm việc"><div className="card form">
      <Loadable data={zones.data} error={zones.error} reload={() => void zones.reload()}>{items => items.length
        ? <Select label="Vùng (bắt buộc)" value={zone} disabled={busy} closeOnSelect onChange={v => pickZone(String(v))}>
          {items.map(z => <Select.Option key={z.id} value={z.id} title={z.name ?? z.code ?? "Vùng nuôi"} />)}
        </Select>
        : <p className="form__hint">Bạn chưa được phân quyền tạo kế hoạch ở vùng nào.</p>}</Loadable>
      {(harvest || other) && zone && <Loadable data={rafts.data} error={rafts.error} reload={() => void rafts.reload()}>{items =>
        <Select label={other ? "Bè (không bắt buộc)" : "Bè thu hoạch (bắt buộc)"} placeholder="Chọn bè" value={raft} disabled={busy} closeOnSelect onChange={v => setRaft(String(v))}>
          {other && <Select.Option value="" title="Không chọn bè: làm cho cả vùng" />}
          {items.map(r => <Select.Option key={r.id} value={r.id} title={r.code ?? ""} />)}
        </Select>}</Loadable>}
      {seeding && zone && <Loadable data={seedOptions.data} error={seedOptions.error} reload={() => void seedOptions.reload()}>{data => data.hasSeedLots
        ? <Select label="Bè thả giống (bắt buộc)" placeholder="Chọn bè" value={raft} disabled={busy} closeOnSelect onChange={v => pickRaft(String(v))}>
          {data.rafts.map(r => {
            // Bè không thả được hoặc nuôi loại hàu khác đợt ươm đang chọn: vẫn hiện kèm lý do, không chọn được.
            const block = blockOf(r, chosenBatch?.kindProductId);
            return <Select.Option key={r.id} value={r.id} disabled={!!block}
              title={block ? `${r.code} · ${block}` : r.cycleProductName ? `${r.code} · đang nuôi ${r.cycleProductName}` : r.code} />;
          })}
        </Select>
        : <p className="form__hint" role="alert">Vùng chưa có giống để thả. Cần một đợt ươm đã xong còn giống trong vùng trước khi lập kế hoạch thả giống.</p>}</Loadable>}
      {seeding && raftList.some(r => !r.canSeed) && <p className="form__hint">Bè nào chưa thả giống được thì hiện lý do trong danh sách và không chọn được.</p>}
      {caring && zone && <Loadable data={nursing.data} error={nursing.error} reload={() => void nursing.reload()}>{items => items.length
        ? <Select label="Đợt ươm đang chạy (bắt buộc)" placeholder="Chọn đợt ươm" value={batch} disabled={busy} closeOnSelect onChange={v => setBatch(String(v))}>
          {items.map(b => <Select.Option key={b.id} value={b.id} title={nursingBatchText(b)} />)}
          {plan?.nurseryBatch && zone === plan.zone.id && !items.some(b => b.id === plan.nurseryBatch?.id) && <Select.Option value={plan.nurseryBatch.id} title={plan.nurseryBatch.code} />}
        </Select>
        : <p className="form__hint" role="alert">Vùng chưa có đợt ươm đang chạy. {action === "Care" ? "Chăm sóc" : "Hoàn tất"} chỉ lập được cho đợt ươm đang ươm.</p>}</Loadable>}
    </div></Section>}
    {sourceStep && zone && <Section step={fixedDay ? 2 : 3} title="Nguồn giống"><div className="card form">
      {seeding && <Loadable data={seedOptions.data} error={seedOptions.error} reload={() => void seedOptions.reload()}>{() => noSeed && !ownBatch
        ? <p className="form__hint">Chưa có đợt ươm nào để lấy giống.</p>
        : <>
          {freeBatches.length || chosenBatch || ownBatch
            ? <Select label="Đợt ươm nguồn (bắt buộc)" placeholder="Chọn đợt ươm" value={source} disabled={busy} closeOnSelect onChange={v => pickBatch(String(v))}>
              {[...freeBatches, ...(chosenBatch && !freeBatches.includes(chosenBatch) ? [chosenBatch] : [])].map(b =>
                <Select.Option key={b.id} value={b.id} title={seedingBatchText(b)} />)}
              {ownBatch && zone === plan?.zone.id && !allBatches.some(b => b.id === ownBatch.id) && <Select.Option value={ownBatch.id} title={ownBatch.code} />}
              {heldBatches.filter(b => b.id !== source).map(b => <Select.Option key={b.id} value={b.id} disabled title={`${seedingBatchText(b)} · đã dành cho kế hoạch khác`} />)}
            </Select>
            : <p className="form__hint" role="alert">{heldBatches.length
              ? "Các đợt ươm phù hợp đã được kế hoạch thả giống khác giữ hết. Giảm số lượng ở kế hoạch đó hoặc chờ ươm thêm giống."
              : `Chưa có đợt ươm đã xong cùng loại hàu với bè ${chosenRaft?.code ?? ""}${chosenRaft?.cycleProductName ? ` (${chosenRaft.cycleProductName})` : ""}. Chọn bè khác hoặc ươm thêm giống đúng loại.`}</p>}
          <NumberInput label="Số lượng dự kiến (mảnh, bắt buộc)" decimal value={quantity} disabled={busy || !source} onChange={setQuantity}
            helperText={chosenBatch ? `Tối đa ${num(chosenBatch.available, "mảnh")}.` : "Chọn đợt ươm trước."} />
          {chosenBatch && <p className="form__hint" role="status">Đợt {chosenBatch.code}: còn {num(chosenBatch.piecesLeft, "mảnh")}
            {chosenBatch.reservedByPlans > 0 ? `, các kế hoạch thả giống khác đang giữ ${num(chosenBatch.reservedByPlans, "mảnh")}` : ""}.
            Kế hoạch này lấy được tối đa {num(chosenBatch.available, "mảnh")}.</p>}
        </>}</Loadable>}
      {starting && <Loadable data={lots.data} error={lots.error} reload={() => void lots.reload()}>{() => <>
        {preferredLot && !lot && !freeLots.some(l => l.id === preferredLot) &&
          <p className="form__hint">Lô giống đã chọn không còn đủ giống để lập kế hoạch ươm. Bạn có thể chọn lô khác.</p>}
        {freeLots.length || chosenLot || ownLot
          ? <Select label="Lô giống nguồn (bắt buộc)" placeholder="Chọn lô giống" value={lot} disabled={busy} closeOnSelect onChange={v => pickLot(String(v))}>
            {[...freeLots, ...(chosenLot && !freeLots.includes(chosenLot) ? [chosenLot] : [])].map(l =>
              <Select.Option key={l.id} value={l.id} title={seedLotText(l)} />)}
            {ownLot && !lotList.some(l => l.id === ownLot.id) && <Select.Option value={ownLot.id} title={[ownLot.code, ownLot.name].filter(Boolean).join(" · ")} />}
            {heldLots.filter(l => l.id !== lot).map(l => <Select.Option key={l.id} value={l.id} disabled title={`${seedLotText(l)} · đã dành cho kế hoạch khác`} />)}
          </Select>
          : <p className="form__hint" role="alert">{heldLots.length
            ? "Các lô giống còn tồn đã được kế hoạch ươm khác giữ hết. Giảm số lượng ở kế hoạch đó hoặc nhập thêm giống."
            : "Không có lô giống còn tồn kho. Nhập giống vào kho trước khi lập kế hoạch ươm."}</p>}
        <NumberInput label={`Số lượng dự kiến (${chosenLot?.unit || "mảnh"}, bắt buộc)`} decimal value={quantity} disabled={busy || !lot} onChange={setQuantity}
          helperText={chosenLot ? `Tối đa ${num(chosenLot.available, chosenLot.unit)}.` : "Chọn lô giống trước."} />
        {chosenLot && <p className="form__hint" role="status">Lô {chosenLot.code}: tồn kho {num(chosenLot.onHand, chosenLot.unit)}
          {chosenLot.reservedByPlans > 0 ? `, các kế hoạch ươm khác đang giữ ${num(chosenLot.reservedByPlans, chosenLot.unit)}` : ""}.
          Kế hoạch này lấy được tối đa {num(chosenLot.available, chosenLot.unit)}.</p>}
      </>}</Loadable>}
    </div></Section>}
    <Section step={(sourceStep && zone ? 4 : 3) - (fixedDay ? 1 : 0)} title="Người làm"><div className="card form">
      <NumberInput label="Số người cần (bắt buộc, không tính người phụ trách)" value={people} disabled={busy} onChange={setPeople} />
      <Loadable data={leads.data} error={leads.error} reload={() => void leads.reload()}>{items => items.length > 1 || plan && items.length && !items.some(l => l.accountId === plan.responsible.id)
        ? <Select label="Người phụ trách" value={responsible} disabled={busy} closeOnSelect onChange={v => setResponsible(String(v))}>
          {items.map(l => <Select.Option key={l.accountId} value={l.accountId} title={l.isCaller ? `${l.name} (tôi)` : l.name} />)}
          {plan && zone === plan.zone.id && !items.some(l => l.accountId === plan.responsible.id) && <Select.Option value={plan.responsible.id} title={plan.responsible.name} />}
        </Select>
        : <p className="form__hint">Người phụ trách: {items[0]?.name ?? plan?.responsible.name ?? "bạn"}.</p>}</Loadable>
      <Input.TextArea label="Ghi chú (không bắt buộc)" value={note} maxLength={500} disabled={busy} onChange={e => setNote(e.target.value)} />
    </div></Section>
    <FormError text={error} />
    <div className="button-stack"><Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save()}>{plan ? "Lưu thay đổi" : "Tạo kế hoạch"}</Button></div>
    {!fixedRequest && !plan && <RecordRequestSheet visible={recording} onClose={() => setRecording(false)}
      onSaved={request => { setRecording(false); setRequestId(request.id); void requests.reload(); }} />}
  </div>;
}
