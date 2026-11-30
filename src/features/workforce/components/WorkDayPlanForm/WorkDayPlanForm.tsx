import type { PurchaseRequest } from "@/features/sales/models/PurchaseRequest";
import type { PlanKind, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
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
import { createWorkDayPlan, planResponsibles } from "@/features/workforce/services/workDayPlanService";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { errorText } from "@/utils/errorText";
import { date, num, parseNumber, todayIso } from "@/utils/format";
import { newOperationId } from "@/utils/operationId";

const MAX_PEOPLE = 500;
/** "2026-11-30" + "07:00" thành thời điểm theo giờ HTX; trống thì không gửi. */
const at = (day: string, time: string) => (time ? `${day}T${time}:00+07:00` : null);
/** Ngày làm thu hoạch không được sau ngày này: ngày nhận đang áp dụng, và ngày của điều chỉnh đang chờ thương lái trả lời. */
const pickupOf = (request: PurchaseRequest) => lastHarvestDay(request);

/**
 * Tạo kế hoạch ngày làm (LABOR-17): Thả giống (một bè), Ươm giống (một vùng), hoặc Thu hoạch cho một yêu cầu mua (quyết định 29/11/2026,
 * chỉ Chủ HTX). Chọn Thu hoạch thì có thêm ô "Yêu cầu thu": các yêu cầu chờ HTX phản hồi hoặc chờ thương lái trả lời mà chưa có kế hoạch, hoặc thêm đơn mới cho khách
 * ngoài app; đủ người rồi Chủ HTX mới nhận đơn. Mở từ một yêu cầu mua (`initialRequestId`) thì kế hoạch chỉ dành cho đúng yêu cầu đó: không đổi loại việc,
 * không chọn yêu cầu khác, không thêm đơn mới. Số người cần là bắt buộc và không tính người phụ trách; mời và xác nhận người ở màn chi tiết.
 */
export default function WorkDayPlanForm({ day: initialDay, initialKind, initialRequestId, onSaved }: {
  day: string; initialKind?: PlanKind; initialRequestId?: string | null; onSaved: (plan: WorkDayPlan) => void;
}) {
  const can = useBusinessPermission();
  const owner = !!useAtomValue(permissionsAtom)?.isCooperativeOwner;
  const kinds: [PlanKind, string][] = [["Seeding", "Thả giống"], ["Nursery", "Ươm giống"], ...(owner ? [["Harvest", "Thu hoạch"] as [PlanKind, string]] : [])];
  const [kind, setKind] = useState<PlanKind>(owner && initialKind === "Harvest" ? "Harvest" : "Seeding");
  const fixedRequest = owner && initialKind === "Harvest" && !!initialRequestId;
  const [requestId, setRequestId] = useState(initialRequestId ?? "");
  const [recording, setRecording] = useState(false);
  const [day, setDay] = useState(initialDay < todayIso() ? todayIso() : initialDay);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [zone, setZone] = useState("");
  const [raft, setRaft] = useState("");
  const [responsible, setResponsible] = useState("");
  const [people, setPeople] = useState("");
  const [note, setNote] = useState("");
  const [operationId] = useState(newOperationId);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const harvest = kind === "Harvest";
  const onRaft = kind !== "Nursery";
  const zones = useLoad(async () => (await zoneLookup()).filter(z => can("WORK_ASSIGNMENTS", "Create", z.id)), []);
  const rafts = useLoad(() => (zone && onRaft ? listRafts(zone, USAGE.inUse) : Promise.resolve([])), [zone, onRaft]);
  const leads = useLoad(() => (zone ? planResponsibles(zone) : Promise.resolve([])), [zone]);
  // Yêu cầu còn thu được: chờ HTX phản hồi hoặc chờ thương lái trả lời điều chỉnh, chưa có kế hoạch thu hoạch.
  const requests = useLoad(async () => {
    if (!harvest) return [];
    const [waiting, answering] = await Promise.all([listPurchaseRequests("awaitingResponse"), listPurchaseRequests("awaitingTraderAgreement")]);
    return [...waiting.items, ...answering.items].filter(r => !r.workPlan);
  }, [harvest]);
  const chosen = requests.data?.find(r => r.id === requestId) ?? null;
  useEffect(() => { if (!zone && zones.data?.length) setZone(zones.data[0].id); }, [zone, zones.data]);
  // Mặc định người phụ trách là chính mình (người gọi); Quản lý vùng chỉ chọn được mình.
  useEffect(() => { if (leads.data?.length && !leads.data.some(l => l.accountId === responsible)) setResponsible((leads.data.find(l => l.isCaller) ?? leads.data[0]).accountId); }, [leads.data, responsible]);
  // Chọn yêu cầu thì ngày làm lấy ngày nhận hàng của yêu cầu, nếu ngày đang chọn sau ngày đó.
  useEffect(() => { if (chosen && day > pickupOf(chosen)) setDay(pickupOf(chosen) < todayIso() ? todayIso() : pickupOf(chosen)); }, [chosen, day]);

  const save = async () => {
    if (lock.current) return;
    const count = parseNumber(people);
    if (harvest && !chosen) { setError(fixedRequest ? "Yêu cầu mua này không lập kế hoạch được nữa: đã có kế hoạch thu hoạch hoặc không còn chờ phản hồi." : "Chọn yêu cầu thu, hoặc thêm đơn mới."); return; }
    if (!zone || (onRaft && !raft)) { setError(onRaft ? "Chọn vùng và bè làm việc." : "Chọn vùng ươm giống."); return; }
    if (day < todayIso()) { setError("Ngày làm việc phải từ hôm nay trở đi."); return; }
    if (chosen && day > pickupOf(chosen)) { setError(`Ngày thu hoạch không được sau ngày nhận hàng ${date(pickupOf(chosen))}.`); return; }
    if (count === null || !Number.isInteger(count) || count < 1 || count > MAX_PEOPLE) { setError(`Số người cần từ 1 đến ${MAX_PEOPLE}, không tính người phụ trách.`); return; }
    if (end && !start) { setError("Nhập giờ bắt đầu trước khi nhập giờ dự kiến xong."); return; }
    if (end && end <= start) { setError("Giờ dự kiến xong phải sau giờ bắt đầu."); return; }
    lock.current = true; setBusy(true); setError("");
    try {
      onSaved(await createWorkDayPlan({
        kind, workDate: day, startsAt: at(day, start), expectedEndAt: at(day, end),
        zoneId: kind === "Nursery" ? zone : null, raftId: onRaft ? raft : null, purchaseRequestId: harvest ? requestId : null,
        responsibleAccountId: responsible || null, requiredPeople: count, note: note.trim() || null, clientOperationId: operationId,
      }));
    } catch (e) { setError(errorText(e)); } finally { lock.current = false; setBusy(false); }
  };

  return <div>
    <h3 className="block__title">Tạo kế hoạch ngày làm</h3>
    <Section step={1} title="Loại việc và ngày"><div className="card form">
      {fixedRequest
        ? <Loadable data={requests.data} error={requests.error} reload={() => void requests.reload()}>{() => chosen
          ? <p className="form__hint">Thu hoạch cho {chosen.code} của {chosen.customer.name}: thu {num(chosen.agreedCages, "lồng")} {chosen.productName}, giao ngày {date(pickupOf(chosen))}. Đủ người thì nhận đơn được.</p>
          : <p className="form__hint">Yêu cầu mua này không lập kế hoạch được nữa: đã có kế hoạch thu hoạch hoặc không còn chờ phản hồi.</p>}</Loadable>
        : <Chips options={kinds} value={kind} onChange={value => { setKind(value); setRaft(""); }} />}
      {harvest && !fixedRequest && <>
        <Loadable data={requests.data} error={requests.error} reload={() => void requests.reload()}>{items => items.length
          ? <Select label="Yêu cầu thu (bắt buộc)" placeholder="Chọn yêu cầu mua" value={requestId} disabled={busy} closeOnSelect onChange={v => setRequestId(String(v))}>
            {items.map(r => <Select.Option key={r.id} value={r.id}
              title={`${r.customer.name} · ${num(r.agreedCages, "lồng")} ${r.productName} · nhận ${date(pickupOf(r))}`} />)}
          </Select>
          : <p className="form__hint">Không có yêu cầu mua nào đang chờ mà chưa có kế hoạch.</p>}</Loadable>
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setRecording(true)}>Thêm đơn mới (khách ngoài app)</Button>
        {chosen && <p className="form__hint">{chosen.code}: thu {num(chosen.agreedCages, "lồng")}, giao ngày {date(pickupOf(chosen))}. Đủ người thì nhận đơn được.</p>}
      </>}
      <DateField label="Ngày làm việc (bắt buộc)" value={day} disabled={busy} onChange={setDay} />
      <NativePicker label="Giờ bắt đầu (không bắt buộc)" type="time" value={start} disabled={busy} onChange={setStart} />
      <NativePicker label="Giờ dự kiến xong (không bắt buộc)" type="time" value={end} disabled={busy} onChange={setEnd} />
    </div></Section>
    <Section step={2} title="Nơi làm việc"><div className="card form">
      <Loadable data={zones.data} error={zones.error} reload={() => void zones.reload()}>{items => items.length
        ? <Select label="Vùng (bắt buộc)" value={zone} disabled={busy} closeOnSelect onChange={v => { setZone(String(v)); setRaft(""); setResponsible(""); }}>
          {items.map(z => <Select.Option key={z.id} value={z.id} title={z.name ?? z.code ?? "Vùng nuôi"} />)}
        </Select>
        : <p className="form__hint">Bạn chưa được phân quyền tạo kế hoạch ở vùng nào.</p>}</Loadable>
      {onRaft && <Loadable data={rafts.data} error={rafts.error} reload={() => void rafts.reload()}>{items =>
        <Select label={harvest ? "Bè thu hoạch (bắt buộc)" : "Bè thả giống (bắt buộc)"} placeholder="Chọn bè" value={raft} disabled={busy} closeOnSelect onChange={v => setRaft(String(v))}>
          {items.map(r => <Select.Option key={r.id} value={r.id} title={r.code ?? ""} />)}
        </Select>}</Loadable>}
    </div></Section>
    <Section step={3} title="Người làm"><div className="card form">
      <NumberInput label="Số người cần (bắt buộc, không tính người phụ trách)" value={people} disabled={busy} onChange={setPeople} />
      <Loadable data={leads.data} error={leads.error} reload={() => void leads.reload()}>{items => items.length > 1
        ? <Select label="Người phụ trách" value={responsible} disabled={busy} closeOnSelect onChange={v => setResponsible(String(v))}>
          {items.map(l => <Select.Option key={l.accountId} value={l.accountId} title={l.isCaller ? `${l.name} (tôi)` : l.name} />)}
        </Select>
        : <p className="form__hint">Người phụ trách: {items[0]?.name ?? "bạn"}.</p>}</Loadable>
      <Input.TextArea label="Ghi chú (không bắt buộc)" value={note} maxLength={500} disabled={busy} onChange={e => setNote(e.target.value)} />
    </div></Section>
    <FormError text={error} />
    <div className="button-stack"><Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save()}>Tạo kế hoạch</Button></div>
    {!fixedRequest && <RecordRequestSheet visible={recording} onClose={() => setRecording(false)}
      onSaved={request => { setRecording(false); setRequestId(request.id); void requests.reload(); }} />}
  </div>;
}
