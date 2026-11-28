import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { useEffect, useRef, useState } from "react";
import { Button, Input, Select } from "zmp-ui";
import { Chips } from "@/components/Chips/Chips";
import DateField from "@/components/DateField/DateField";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { Section } from "@/components/Section/Section";
import { listRafts, USAGE, zoneLookup } from "@/features/farming/services/farmService";
import NativePicker from "@/features/workforce/components/NativePicker/NativePicker";
import { createWorkDayPlan, planResponsibles } from "@/features/workforce/services/workDayPlanService";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { errorText } from "@/utils/errorText";
import { parseNumber, todayIso } from "@/utils/format";
import { newOperationId } from "@/utils/operationId";

type Kind = "Seeding" | "Nursery";
const KINDS: [Kind, string][] = [["Seeding", "Thả giống"], ["Nursery", "Ươm giống"]];
const MAX_PEOPLE = 500;
/** "2026-11-30" + "07:00" thành thời điểm theo giờ HTX; trống thì không gửi. */
const at = (day: string, time: string) => (time ? `${day}T${time}:00+07:00` : null);

/**
 * Tạo kế hoạch ngày làm Thả giống (một bè) hoặc Ươm giống (một vùng) cho vùng mình được phân công. Kế hoạch Thu hoạch chỉ đến từ
 * kế hoạch thu hoạch (KHT) nên không tạo ở đây. Số người cần là bắt buộc và không tính người phụ trách; mời và xác nhận người ở màn chi tiết.
 */
export default function WorkDayPlanForm({ day: initialDay, onSaved }: { day: string; onSaved: (plan: WorkDayPlan) => void }) {
  const can = useBusinessPermission();
  const [kind, setKind] = useState<Kind>("Seeding");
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
  const zones = useLoad(async () => (await zoneLookup()).filter(z => can("WORK_ASSIGNMENTS", "Create", z.id)), []);
  const rafts = useLoad(() => (zone && kind === "Seeding" ? listRafts(zone, USAGE.inUse) : Promise.resolve([])), [zone, kind]);
  const leads = useLoad(() => (zone ? planResponsibles(zone) : Promise.resolve([])), [zone]);
  useEffect(() => { if (!zone && zones.data?.length) setZone(zones.data[0].id); }, [zone, zones.data]);
  // Mặc định người phụ trách là chính mình (người gọi); Quản lý vùng chỉ chọn được mình.
  useEffect(() => { if (leads.data?.length && !leads.data.some(l => l.accountId === responsible)) setResponsible((leads.data.find(l => l.isCaller) ?? leads.data[0]).accountId); }, [leads.data, responsible]);

  const save = async () => {
    if (lock.current) return;
    const count = parseNumber(people);
    if (!zone || (kind === "Seeding" && !raft)) { setError(kind === "Seeding" ? "Chọn vùng và bè thả giống." : "Chọn vùng ươm giống."); return; }
    if (day < todayIso()) { setError("Ngày làm việc phải từ hôm nay trở đi."); return; }
    if (count === null || !Number.isInteger(count) || count < 1 || count > MAX_PEOPLE) { setError(`Số người cần từ 1 đến ${MAX_PEOPLE}, không tính người phụ trách.`); return; }
    if (end && !start) { setError("Nhập giờ bắt đầu trước khi nhập giờ dự kiến xong."); return; }
    if (end && end <= start) { setError("Giờ dự kiến xong phải sau giờ bắt đầu."); return; }
    lock.current = true; setBusy(true); setError("");
    try {
      onSaved(await createWorkDayPlan({
        kind, workDate: day, startsAt: at(day, start), expectedEndAt: at(day, end),
        zoneId: kind === "Nursery" ? zone : null, raftId: kind === "Seeding" ? raft : null,
        responsibleAccountId: responsible || null, requiredPeople: count, note: note.trim() || null, clientOperationId: operationId,
      }));
    } catch (e) { setError(errorText(e)); } finally { lock.current = false; setBusy(false); }
  };

  return <div>
    <h3 className="block__title">Tạo kế hoạch ngày làm</h3>
    <p className="form__hint">Kế hoạch thu hoạch được tạo cùng kế hoạch thu hoạch (KHT) trên web nên không tạo ở đây.</p>
    <Section step={1} title="Loại việc và ngày"><div className="card form">
      <Chips options={KINDS} value={kind} onChange={value => { setKind(value); setRaft(""); }} />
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
      {kind === "Seeding" && <Loadable data={rafts.data} error={rafts.error} reload={() => void rafts.reload()}>{items =>
        <Select label="Bè thả giống (bắt buộc)" placeholder="Chọn bè" value={raft} disabled={busy} closeOnSelect onChange={v => setRaft(String(v))}>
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
  </div>;
}
